import { PasswordRecoveryService } from './password-recovery.service';
import { ADMIN_LOGIN_ROLES, INSTRUCTOR_LOGIN_ROLES, USER_LOGIN_ROLES } from '@/common/constants/allow-role';
import { UserRole } from '@/modules/users/domain/enum/user.role';
import { AppException } from '@/common/exception/app.exception';
import { ErrorCode } from '@/common/enum/error-code.enum';

const EMAIL = 'teacher@example.com';

function build(role: UserRole, tokenPayload: Record<string, unknown> = {}) {
  const user = {
    id: 7,
    email: EMAIL,
    role,
    updatedAt: null as Date | null,
    update: jest.fn(),
  };

  const userRepository = {
    findByEmail: jest.fn().mockResolvedValue(user),
    findById: jest.fn().mockResolvedValue(user),
    save: jest.fn().mockResolvedValue(user),
  };
  const tokenService = {
    generatePasswordResetToken: jest.fn().mockReturnValue('reset-jwt'),
    verifyPasswordResetToken: jest.fn().mockReturnValue({
      sub: 7,
      email: EMAIL,
      type: 'password-reset',
      iat: Math.floor(Date.now() / 1000),
      ...tokenPayload,
    }),
  };
  const mailService = { sendPasswordReset: jest.fn().mockResolvedValue(undefined) };
  const passwordService = { hash: jest.fn().mockResolvedValue('hashed-password') };
  const refreshSessionRepository = {
    revokeAllForUser: jest.fn().mockResolvedValue(undefined),
  };

  const service = new PasswordRecoveryService(
    userRepository as never,
    tokenService as never,
    mailService as never,
    passwordService as never,
    refreshSessionRepository as never,
  );

  return {
    service,
    user,
    userRepository,
    tokenService,
    mailService,
    passwordService,
    refreshSessionRepository,
  };
}

describe('PasswordRecoveryService', () => {
  it('sends the reset email when the account role belongs to the portal', async () => {
    const { service, mailService } = build(UserRole.INSTRUCTOR);

    const result = await service.requestReset(EMAIL, {
      audience: 'instructor',
      allowedRoles: INSTRUCTOR_LOGIN_ROLES,
    });

    expect(mailService.sendPasswordReset).toHaveBeenCalledWith(
      EMAIL,
      'reset-jwt',
      'instructor',
    );
    expect(result.message).toContain('If an account exists');
  });

  it('never emails an admin through the client portal recovery flow', async () => {
    const { service, mailService } = build(UserRole.ADMIN);

    const result = await service.requestReset(EMAIL, {
      audience: 'client',
      allowedRoles: USER_LOGIN_ROLES,
    });

    expect(mailService.sendPasswordReset).not.toHaveBeenCalled();
    expect(result.message).toContain('If an account exists');
  });

  it('never emails a student through the instructor portal recovery flow', async () => {
    const { service, mailService } = build(UserRole.STUDENT);

    await service.requestReset(EMAIL, {
      audience: 'instructor',
      allowedRoles: INSTRUCTOR_LOGIN_ROLES,
    });

    expect(mailService.sendPasswordReset).not.toHaveBeenCalled();
  });

  it('keeps the generic response when the mail provider fails', async () => {
    const { service, mailService } = build(UserRole.INSTRUCTOR);
    mailService.sendPasswordReset.mockRejectedValue(new Error('smtp down'));

    const result = await service.requestReset(EMAIL, {
      audience: 'instructor',
      allowedRoles: INSTRUCTOR_LOGIN_ROLES,
    });

    expect(result.message).toContain('If an account exists');
  });

  it('updates the password and revokes every refresh session', async () => {
    const { service, user, userRepository, passwordService, refreshSessionRepository } =
      build(UserRole.INSTRUCTOR);

    const result = await service.reset({
      token: 'reset-jwt',
      password: 'MatKhau@123',
      confirmPassword: 'MatKhau@123',
    });

    expect(passwordService.hash).toHaveBeenCalledWith('MatKhau@123');
    expect(user.update).toHaveBeenCalledWith({ password: 'hashed-password' });
    expect(userRepository.save).toHaveBeenCalledWith(user);
    expect(refreshSessionRepository.revokeAllForUser).toHaveBeenCalledWith(7, null);
    expect(result.message).toBe('Password reset successfully');
  });

  it('rejects a token that was already used by a newer password change', async () => {
    const { service, user } = build(UserRole.INSTRUCTOR, {
      iat: 1_600_000_000,
    });
    user.updatedAt = new Date('2026-01-01T00:00:00Z');

    await expect(
      service.reset({
        token: 'reset-jwt',
        password: 'MatKhau@123',
        confirmPassword: 'MatKhau@123',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.INVALID_PASSWORD_RESET_TOKEN });
  });

  it('maps an invalid token to INVALID_PASSWORD_RESET_TOKEN', async () => {
    const { service, tokenService } = build(UserRole.INSTRUCTOR);
    tokenService.verifyPasswordResetToken.mockImplementation(() => {
      throw new Error('jwt expired');
    });

    await expect(
      service.reset({
        token: 'bad-token',
        password: 'MatKhau@123',
        confirmPassword: 'MatKhau@123',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.INVALID_PASSWORD_RESET_TOKEN });
  });

  it('rejects a token that belongs to another account', async () => {
    const { service } = build(UserRole.INSTRUCTOR, { email: 'someone-else@example.com' });

    await expect(
      service.reset({
        token: 'reset-jwt',
        password: 'MatKhau@123',
        confirmPassword: 'MatKhau@123',
      }),
    ).rejects.toBeInstanceOf(AppException);
  });
});
