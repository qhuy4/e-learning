import { HttpStatus } from '@nestjs/common';
import {
  INSTRUCTOR_LOGIN_ROLES,
  USER_LOGIN_ROLES,
  ADMIN_LOGIN_ROLES,
} from '@/common/constants/allow-role';
import { TokenService } from '@/common/service/token.service';
import { RefreshSessionRepository } from '@/modules/auth/infrastructure/repository/refresh-session.repository';
import { UserRepository } from '@/modules/users/infrastructure/repository/user.repository';
import { UserRole } from '@/modules/users/domain/enum/user.role';
import { UserStatus } from '@/modules/users/domain/enum/user.status';
import { RefreshTokenCommand } from '../command/refresh-token.command';
import { RefreshTokenHandler } from './refresh-token.handler';

describe('Portal refresh permissions', () => {
  const findById = jest.fn();
  const rotate = jest.fn().mockResolvedValue({ userId: 42 });
  const handler = new RefreshTokenHandler(
    {
      verifyRefreshToken: () => ({ type: 'refresh', sub: 42 }),
      hashRefreshToken: () => 'hash',
      generateRefreshToken: () => ({ token: 'next' }),
      generateAccessToken: () => 'access',
    } as unknown as TokenService,
    { rotate } as unknown as RefreshSessionRepository,
    { findById } as unknown as UserRepository,
  );

  beforeEach(() => jest.clearAllMocks());

  it.each([
    null,
    { role: UserRole.STUDENT, status: UserStatus.ACTIVE },
    { role: UserRole.ADMIN, status: UserStatus.ACTIVE },
    { role: UserRole.INSTRUCTOR, status: UserStatus.BLOCKED },
    { role: UserRole.INSTRUCTOR, status: UserStatus.PENDING },
  ])('refuses instructor refresh before rotation for %j', async (user) => {
    findById.mockResolvedValue(user);
    await expect(
      handler.execute(new RefreshTokenCommand('token', INSTRUCTOR_LOGIN_ROLES)),
    ).rejects.toMatchObject({ statusCode: HttpStatus.UNAUTHORIZED });
    expect(rotate).not.toHaveBeenCalled();
  });

  it.each([
    [UserRole.INSTRUCTOR, INSTRUCTOR_LOGIN_ROLES],
    [UserRole.INSTRUCTOR, USER_LOGIN_ROLES],
    [UserRole.STUDENT, USER_LOGIN_ROLES],
    [UserRole.ADMIN, ADMIN_LOGIN_ROLES],
  ] as const)('allows active role %s in portal %j', async (role, roles) => {
    findById.mockResolvedValue({ role, status: UserStatus.ACTIVE });
    await expect(
      handler.execute(new RefreshTokenCommand('token', roles)),
    ).resolves.toEqual({ accessToken: 'access', refreshToken: 'next' });
    expect(findById).toHaveBeenCalledWith(42);
    expect(rotate).toHaveBeenCalledTimes(1);
  });
});
