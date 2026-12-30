import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { HttpStatus, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';

import { AppException } from '@/common/exception/app.exception';
import { ErrorCode } from '@/common/enum/error-code.enum';
import { PasswordService } from '@/common/service/password.service';
import { TokenService } from '@/common/service/token.service';
import { GoogleLoginCommand } from '@/modules/auth/application/command/google-login.command';
import { LoginResult } from '@/modules/auth/application/command/login.result';
import { RefreshSessionRepository } from '@/modules/auth/infrastructure/repository/refresh-session.repository';
import { GoogleAuthService } from '@/modules/auth/services/google-auth.service';
import { User } from '@/modules/users/domain/entity/user.entity';
import { UserProfile } from '@/modules/users/domain/entity/user-profile.entity';
import { UserStatus } from '@/modules/users/domain/enum/user.status';
import { UserProfileRepository } from '@/modules/users/infrastructure/repository/user-profile.repository';
import { UserRepository } from '@/modules/users/infrastructure/repository/user.repository';

@CommandHandler(GoogleLoginCommand)
export class GoogleLoginHandler implements ICommandHandler<GoogleLoginCommand> {
  private readonly logger = new Logger(GoogleLoginHandler.name);

  constructor(
    private readonly googleAuthService: GoogleAuthService,
    private readonly userRepository: UserRepository,
    private readonly userProfileRepository: UserProfileRepository,
    private readonly passwordService: PasswordService,
    private readonly tokenService: TokenService,
    private readonly refreshTokenRepository: RefreshSessionRepository,
  ) {}

  /**
   * Sign a user in with a Google ID token issued by Google Identity Services.
   *
   * Existing accounts are signed in directly; accounts that do not exist yet
   * are created as active students because Google has already verified the
   * email address (no email verification step is needed).
   *
   * @param command Google credential (ID token) plus the roles allowed on
   * this login surface.
   * @returns Access token, refresh token and user profile.
   * @throws AppException When the Google token is invalid, the role is not
   * allowed on this surface, or the account is blocked.
   */
  async execute(command: GoogleLoginCommand): Promise<LoginResult> {
    const googleProfile = await this.googleAuthService.verifyIdToken(
      command.credential,
    );

    let user = await this.userRepository.findByEmail(googleProfile.email);

    if (!user) {
      const randomPassword = await this.passwordService.hash(randomUUID());
      const createdUser = await this.userRepository.create(
        User.create({
          name: googleProfile.name,
          email: googleProfile.email,
          password: randomPassword,
          status: UserStatus.ACTIVE,
        }),
      );

      if (createdUser.id === null) {
        throw new AppException(
          ErrorCode.INTERNAL_SERVER_ERROR,
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
      }

      await this.userProfileRepository.create(
        UserProfile.create({
          userId: createdUser.id,
          avatarUrl: googleProfile.picture,
        }),
      );

      this.logger.log(
        `Created student account ${createdUser.id} from Google login`,
      );
      user = createdUser;
    }

    if (!command.allowedRoles.includes(user.role)) {
      throw new AppException(
        ErrorCode.INVALID_PERMISSION,
        HttpStatus.FORBIDDEN,
      );
    }
    if (user.status === UserStatus.BLOCKED) {
      throw new AppException(ErrorCode.ACCOUNT_BLOCKED, HttpStatus.FORBIDDEN, {
        reason: user.blockReason,
      });
    }
    // Google already proved ownership of the email, so pending accounts are
    // activated instead of being asked to verify via email link.
    if (user.status === UserStatus.PENDING) {
      user.activate();
      await this.userRepository.save(user);
    }
    if (user.id === null) {
      throw new AppException(
        ErrorCode.INTERNAL_SERVER_ERROR,
        HttpStatus.UNAUTHORIZED,
      );
    }

    const userProfile = await this.userProfileRepository.findByUserId(user.id);
    const accessToken = this.tokenService.generateAccessToken(user.id);

    const { token: refreshToken } = this.tokenService.generateRefreshToken(
      user.id,
    );

    const tokenHash = this.tokenService.hashRefreshToken(refreshToken);

    const tokenFamily = randomUUID();

    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    await this.refreshTokenRepository.create({
      id: randomUUID(),
      userId: user.id,
      tokenHash,
      tokenFamily,
      expiresAt,
      revokedAt: null,
    });

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatar: userProfile?.avatarUrl ?? null,
      },
    };
  }
}
