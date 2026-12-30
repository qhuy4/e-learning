import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';

import { AppException } from '@/common/exception/app.exception';
import { ErrorCode } from '@/common/enum/error-code.enum';

export interface GoogleLoginProfile {
  email: string;
  name: string;
  picture: string | null;
}

/**
 * Verifies Google ID tokens (Sign in with Google - credential flow).
 *
 * The frontend obtains an ID token from Google Identity Services and sends
 * it to the backend; this service verifies the token signature and audience
 * so the identity asserted by Google can be trusted.
 */
@Injectable()
export class GoogleAuthService {
  private readonly logger = new Logger(GoogleAuthService.name);
  private readonly clientId: string | null;
  private readonly oauthClient: OAuth2Client | null;

  constructor(configService: ConfigService) {
    const clientId = configService.get<string>('GOOGLE_CLIENT_ID')?.trim();

    this.clientId = clientId ? clientId : null;
    this.oauthClient = this.clientId ? new OAuth2Client(this.clientId) : null;

    if (!this.clientId) {
      this.logger.warn(
        'GOOGLE_CLIENT_ID is not configured; Google login is disabled',
      );
    }
  }

  /**
   * Verify a Google ID token received from the frontend.
   *
   * @param credential Raw ID token (JWT) issued by Google Identity Services.
   * @returns Email, name and picture asserted by Google.
   * @throws AppException When Google login is not configured, the token is
   * invalid/expired, or the email has not been verified by Google.
   */
  async verifyIdToken(credential: string): Promise<GoogleLoginProfile> {
    if (!this.oauthClient || !this.clientId) {
      this.logger.error('Google login requested but GOOGLE_CLIENT_ID is unset');
      throw new AppException(
        ErrorCode.INTERNAL_SERVER_ERROR,
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }

    let payload:
      | {
          email?: string;
          email_verified?: boolean;
          name?: string;
          picture?: string;
        }
      | undefined;

    try {
      const ticket = await this.oauthClient.verifyIdToken({
        idToken: credential,
        audience: this.clientId,
      });
      payload = ticket.getPayload();
    } catch {
      throw new AppException(
        ErrorCode.INVALID_GOOGLE_CREDENTIAL,
        HttpStatus.UNAUTHORIZED,
      );
    }

    if (
      !payload?.email ||
      payload.email_verified !== true ||
      !payload.email.includes('@')
    ) {
      throw new AppException(
        ErrorCode.INVALID_GOOGLE_CREDENTIAL,
        HttpStatus.UNAUTHORIZED,
      );
    }

    return {
      email: payload.email.toLowerCase(),
      name: payload.name?.trim() || payload.email.split('@')[0],
      picture: payload.picture ?? null,
    };
  }
}
