import { HttpStatus, Injectable } from '@nestjs/common';

import { AppException } from '@/common/exception/app.exception';
import { ErrorCode } from '@/common/enum/error-code.enum';
import { PasswordService } from '@/common/service/password.service';
import { TokenService } from '@/common/service/token.service';
import { UserRole } from '@/modules/users/domain/enum/user.role';
import { UserRepository } from '@/modules/users/infrastructure/repository/user.repository';
import { ResetPasswordDto } from '@/modules/auth/presentation/dto/reset-password.dto';
import { RefreshSessionRepository } from '@/modules/auth/infrastructure/repository/refresh-session.repository';
import { MailService, ResetAudience } from '@/modules/auth/services/mail.service';

export interface RequestResetOptions {
  audience: ResetAudience;
  /** Chỉ gửi email khi tài khoản thuộc role của cổng đang yêu cầu. */
  allowedRoles: readonly UserRole[];
}

/**
 * Luồng quên mật khẩu dùng chung cho các cổng. Trả về thông báo chung
 * cho mọi trường hợp (email tồn tại hay không) để không lộ danh sách tài khoản.
 */
@Injectable()
export class PasswordRecoveryService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly tokenService: TokenService,
    private readonly mailService: MailService,
    private readonly passwordService: PasswordService,
    private readonly refreshSessionRepository: RefreshSessionRepository,
  ) {}

  async requestReset(
    email: string,
    options: RequestResetOptions,
  ): Promise<{ message: string }> {
    const user = await this.userRepository.findByEmail(
      email.trim().toLowerCase(),
    );

    if (user?.id && options.allowedRoles.includes(user.role)) {
      const token = this.tokenService.generatePasswordResetToken(
        user.id,
        user.email,
      );
      try {
        await this.mailService.sendPasswordReset(
          user.email,
          token,
          options.audience,
        );
      } catch {
        // Preserve the generic response. The user can safely retry later.
      }
    }

    return {
      message: 'If an account exists, password reset instructions have been sent',
    };
  }

  async reset(dto: ResetPasswordDto): Promise<{ message: string }> {
    try {
      const payload = this.tokenService.verifyPasswordResetToken(dto.token);
      if (payload.type !== 'password-reset')
        throw new Error('Invalid token type');

      const user = await this.userRepository.findById(Number(payload.sub));
      if (
        !user ||
        user.id === null ||
        user.email.toLowerCase() !== payload.email.toLowerCase()
      ) {
        throw new Error('Token does not match the user');
      }

      // A newer user update means the reset token has already been consumed.
      if (user.updatedAt && user.updatedAt.getTime() / 1000 > payload.iat) {
        throw new Error('Token has already been used');
      }

      user.update({ password: await this.passwordService.hash(dto.password) });
      await this.userRepository.save(user);
      await this.refreshSessionRepository.revokeAllForUser(user.id, null);

      return { message: 'Password reset successfully' };
    } catch (error) {
      if (error instanceof AppException) throw error;
      throw new AppException(
        ErrorCode.INVALID_PASSWORD_RESET_TOKEN,
        HttpStatus.BAD_REQUEST,
      );
    }
  }
}
