import { HttpStatus } from '@nestjs/common';
import {
  INSTRUCTOR_LOGIN_ROLES,
  USER_LOGIN_ROLES as USER_ROLES,
} from '@/common/constants/allow-role';

import { AppException } from '@/common/exception/app.exception';
import { ErrorCode } from '@/common/enum/error-code.enum';
import { TokenService } from '@/common/service/token.service';
import { RefreshSessionRepository } from '@/modules/auth/infrastructure/repository/refresh-session.repository';
import { GoogleLoginCommand } from '@/modules/auth/application/command/google-login.command';
import { GoogleLoginHandler } from '@/modules/auth/application/command-handler/google-login.handler';
import { GoogleAuthService } from '@/modules/auth/services/google-auth.service';
import { User } from '@/modules/users/domain/entity/user.entity';
import { UserRole } from '@/modules/users/domain/enum/user.role';
import { UserStatus } from '@/modules/users/domain/enum/user.status';
import { UserProfileRepository } from '@/modules/users/infrastructure/repository/user-profile.repository';
import { UserRepository } from '@/modules/users/infrastructure/repository/user.repository';

function buildUser(params: {
  id: number;
  email: string;
  role?: UserRole;
  status?: UserStatus;
}): User {
  return User.restore({
    id: params.id,
    name: 'Existing User',
    email: params.email,
    password: '$2b$10$abcdefghijklmnopqrstuv',
    status: params.status ?? UserStatus.ACTIVE,
    role: params.role ?? UserRole.STUDENT,
    blockReason: null,
    blockedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    profile: null,
  });
}

describe('GoogleLoginHandler', () => {
  let handler: GoogleLoginHandler;
  let verifyIdToken: jest.Mock;
  let findByEmail: jest.Mock;
  let create: jest.Mock;
  let save: jest.Mock;
  let profileCreate: jest.Mock;
  let findByUserId: jest.Mock;
  let refreshCreate: jest.Mock;

  const googleProfile = {
    email: 'member@gmail.com',
    name: 'Hoc Vien Google',
    picture: 'https://example.com/avatar.png',
  };

  beforeEach(() => {
    verifyIdToken = jest.fn().mockResolvedValue(googleProfile);
    findByEmail = jest.fn().mockResolvedValue(null);
    create = jest.fn().mockImplementation((user: User) =>
      Promise.resolve(
        User.restore({
          id: 10,
          name: user.name,
          email: user.email,
          password: user.password,
          status: user.status,
          role: user.role,
          blockReason: null,
          blockedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
          profile: null,
        }),
      ),
    );
    save = jest.fn().mockResolvedValue(undefined);
    profileCreate = jest
      .fn()
      .mockResolvedValue({
        id: 1,
        userId: 10,
        avatarUrl: googleProfile.picture,
      });
    findByUserId = jest
      .fn()
      .mockResolvedValue({ avatarUrl: googleProfile.picture });
    refreshCreate = jest.fn().mockResolvedValue(undefined);

    handler = new GoogleLoginHandler(
      { verifyIdToken } as unknown as GoogleAuthService,
      { findByEmail, create, save } as unknown as UserRepository,
      {
        findByUserId,
        create: profileCreate,
      } as unknown as UserProfileRepository,
      {
        hash: jest.fn().mockResolvedValue('hashed-random-password'),
        compare: jest.fn(),
      },
      {
        generateAccessToken: jest.fn().mockReturnValue('access-token'),
        generateRefreshToken: jest
          .fn()
          .mockReturnValue({ token: 'refresh-token' }),
        hashRefreshToken: jest.fn().mockReturnValue('hashed-refresh'),
      } as unknown as TokenService,
      { create: refreshCreate } as unknown as RefreshSessionRepository,
    );
  });

  it('creates an active student account with Google avatar for unknown email', async () => {
    const result = await handler.execute(
      new GoogleLoginCommand('fake-credential', USER_ROLES),
    );

    expect(verifyIdToken).toHaveBeenCalledWith('fake-credential');
    expect(create).toHaveBeenCalledTimes(1);
    const createdUser = create.mock.calls[0][0];
    expect(createdUser.status).toBe(UserStatus.ACTIVE);
    expect(createdUser.role).toBe(UserRole.STUDENT);
    expect(createdUser.email).toBe('member@gmail.com');
    expect(profileCreate).toHaveBeenCalledWith(
      expect.objectContaining({ avatarUrl: googleProfile.picture }),
    );
    expect(result.accessToken).toBe('access-token');
    expect(result.refreshToken).toBe('refresh-token');
    expect(result.user).toEqual({
      id: 10,
      email: 'member@gmail.com',
      name: 'Hoc Vien Google',
      avatar: googleProfile.picture,
    });
    expect(refreshCreate).toHaveBeenCalledTimes(1);
  });

  it('signs in an existing account and keeps its data', async () => {
    findByEmail.mockResolvedValue(
      buildUser({ id: 42, email: googleProfile.email }),
    );

    const result = await handler.execute(
      new GoogleLoginCommand('fake-credential', USER_ROLES),
    );

    expect(create).not.toHaveBeenCalled();
    expect(result.user.id).toBe(42);
    expect(refreshCreate).toHaveBeenCalledTimes(1);
  });

  it('activates a pending account because Google already verified the email', async () => {
    const pending = buildUser({
      id: 7,
      email: googleProfile.email,
      status: UserStatus.PENDING,
    });
    findByEmail.mockResolvedValue(pending);

    const result = await handler.execute(
      new GoogleLoginCommand('fake-credential', USER_ROLES),
    );

    expect(save).toHaveBeenCalledTimes(1);
    expect(pending.status).toBe(UserStatus.ACTIVE);
    expect(result.user.id).toBe(7);
  });

  it('rejects blocked accounts with ACCOUNT_BLOCKED', async () => {
    const blocked = buildUser({
      id: 5,
      email: googleProfile.email,
      status: UserStatus.BLOCKED,
    });
    blocked.block('Vi pham noi quy');
    findByEmail.mockResolvedValue(blocked);

    await expect(
      handler.execute(new GoogleLoginCommand('fake-credential', USER_ROLES)),
    ).rejects.toMatchObject({
      code: ErrorCode.ACCOUNT_BLOCKED,
      statusCode: HttpStatus.FORBIDDEN,
    });
    expect(refreshCreate).not.toHaveBeenCalled();
  });

  it('rejects accounts whose role is not allowed on this login surface', async () => {
    findByEmail.mockResolvedValue(
      buildUser({ id: 1, email: googleProfile.email, role: UserRole.ADMIN }),
    );

    await expect(
      handler.execute(new GoogleLoginCommand('fake-credential', USER_ROLES)),
    ).rejects.toMatchObject({
      code: ErrorCode.INVALID_PERMISSION,
      statusCode: HttpStatus.FORBIDDEN,
    });
    expect(refreshCreate).not.toHaveBeenCalled();
  });

  describe('instructor portal', () => {
    const command = new GoogleLoginCommand('google-id', INSTRUCTOR_LOGIN_ROLES);

    it('uses the same active instructor account in both portals', async () => {
      findByEmail.mockResolvedValue(
        buildUser({
          id: 42,
          email: googleProfile.email,
          role: UserRole.INSTRUCTOR,
        }),
      );
      const instructor = await handler.execute(command);
      const student = await handler.execute(
        new GoogleLoginCommand('google-id', USER_ROLES),
      );

      expect(findByEmail).toHaveBeenCalledWith(googleProfile.email);
      expect(instructor.user.id).toBe(42);
      expect(instructor.user).toEqual(student.user);
      expect(refreshCreate).toHaveBeenCalledTimes(2);
      expect(create).not.toHaveBeenCalled();
      expect(save).not.toHaveBeenCalled();
    });

    it.each([
      [null, UserStatus.ACTIVE, ErrorCode.INVALID_PERMISSION],
      [UserRole.STUDENT, UserStatus.ACTIVE, ErrorCode.INVALID_PERMISSION],
      [UserRole.STUDENT, UserStatus.PENDING, ErrorCode.INVALID_PERMISSION],
      [UserRole.ADMIN, UserStatus.ACTIVE, ErrorCode.INVALID_PERMISSION],
      [
        UserRole.INSTRUCTOR,
        UserStatus.PENDING,
        ErrorCode.EMAIL_VERIFICATION_REQUIRED,
      ],
      [UserRole.INSTRUCTOR, UserStatus.BLOCKED, ErrorCode.ACCOUNT_BLOCKED],
    ] as const)(
      'denies role %s with status %s without writes',
      async (role, status, code) => {
        const user =
          role === null
            ? null
            : buildUser({ id: 8, email: googleProfile.email, role, status });
        findByEmail.mockResolvedValue(user);
        await expect(handler.execute(command)).rejects.toMatchObject({
          code,
          statusCode: HttpStatus.FORBIDDEN,
        });
        if (user) expect(user.status).toBe(status);
        expect(create).not.toHaveBeenCalled();
        expect(profileCreate).not.toHaveBeenCalled();
        expect(save).not.toHaveBeenCalled();
        expect(refreshCreate).not.toHaveBeenCalled();
      },
    );
  });

  it('does not activate a pending instructor through student Google login', async () => {
    findByEmail.mockResolvedValue(
      buildUser({
        id: 42,
        email: googleProfile.email,
        role: UserRole.INSTRUCTOR,
        status: UserStatus.PENDING,
      }),
    );
    await expect(
      handler.execute(new GoogleLoginCommand('google-id', USER_ROLES)),
    ).rejects.toMatchObject({ code: ErrorCode.EMAIL_VERIFICATION_REQUIRED });
    expect(save).not.toHaveBeenCalled();
    expect(refreshCreate).not.toHaveBeenCalled();
  });

  it('propagates invalid Google credential errors', async () => {
    verifyIdToken.mockRejectedValue(
      new AppException(
        ErrorCode.INVALID_GOOGLE_CREDENTIAL,
        HttpStatus.UNAUTHORIZED,
      ),
    );

    await expect(
      handler.execute(new GoogleLoginCommand('bad-credential', USER_ROLES)),
    ).rejects.toMatchObject({
      code: ErrorCode.INVALID_GOOGLE_CREDENTIAL,
      statusCode: HttpStatus.UNAUTHORIZED,
    });
    expect(findByEmail).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });
});
