import { HttpStatus, INestApplication, ValidationPipe } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { AppException } from '@/common/exception/app.exception';
import { GlobalExceptionFilter } from '@/common/exception/global.exception';
import { ResponseInterceptor } from '@/common/exception/response.interceptor';
import { ErrorCode } from '@/common/enum/error-code.enum';
import { MailService } from '@/modules/auth/services/mail.service';
import { PasswordRecoveryService } from '@/modules/auth/services/password-recovery.service';
import { UserAuthController } from '@/modules/auth/presentation/controllers/user-auth.controller';
import { InstructorAuthController } from '@/modules/auth/presentation/controllers/instructor-auth.controller';
import { UserRole } from '@/modules/users/domain/enum/user.role';
import { TokenService } from '@/common/service/token.service';
import { UserRepository } from '@/modules/users/infrastructure/repository/user.repository';

describe('Google login (HTTP contract)', () => {
  let app: INestApplication;
  let execute: jest.Mock;

  beforeEach(async () => {
    execute = jest.fn();

    const moduleRef = await Test.createTestingModule({
      controllers: [UserAuthController, InstructorAuthController],
      providers: [
        { provide: CommandBus, useValue: { execute } },
        { provide: TokenService, useValue: {} },
        { provide: MailService, useValue: {} },
        { provide: UserRepository, useValue: {} },
        { provide: PasswordRecoveryService, useValue: {} },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    app.useGlobalInterceptors(new ResponseInterceptor());
    app.useGlobalFilters(new GlobalExceptionFilter());
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('returns access token + user and sets the refresh cookie on success', async () => {
    execute.mockResolvedValue({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      user: { id: 9, email: 'member@gmail.com', name: 'Member', avatar: null },
    });

    const response = await request(app.getHttpServer())
      .post('/auth/google')
      .send({ credential: 'google-id-token' })
      .expect(HttpStatus.CREATED);

    expect(response.body).toMatchObject({
      success: true,
      data: {
        accessToken: 'access-token',
        user: { id: 9, email: 'member@gmail.com' },
      },
    });

    const cookie = (
      response.headers['set-cookie'] as unknown as string[] | undefined
    )?.[0];
    expect(cookie).toContain('refresh_token=refresh-token');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Path=/auth');

    const command = execute.mock.calls[0][0] as { credential: string };
    expect(command.credential).toBe('google-id-token');
  });

  it('uses server-side instructor roles and isolates the refresh cookie', async () => {
    execute.mockResolvedValue({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      user: { id: 9, email: 'member@gmail.com', name: 'Member', avatar: null },
    });
    const response = await request(app.getHttpServer())
      .post('/instructor/auth/google')
      .send({ credential: 'google-id-token', allowedRoles: [UserRole.STUDENT] })
      .expect(HttpStatus.CREATED);

    expect(execute).toHaveBeenCalledWith(
      expect.objectContaining({
        credential: 'google-id-token',
        allowedRoles: [UserRole.INSTRUCTOR],
      }),
    );
    expect(response.body.data).toEqual({
      accessToken: 'access-token',
      user: expect.objectContaining({ id: 9 }),
    });
    const cookie = response.headers['set-cookie']?.[0];
    expect(cookie).toContain('refresh_token=refresh-token');
    expect(cookie).toContain('Path=/instructor/auth');
    expect(cookie).toContain('HttpOnly');
  });

  it('does not set an instructor cookie on denial', async () => {
    execute.mockRejectedValue(
      new AppException(ErrorCode.INVALID_PERMISSION, HttpStatus.FORBIDDEN),
    );
    const response = await request(app.getHttpServer())
      .post('/instructor/auth/google')
      .send({ credential: 'google-id-token' })
      .expect(HttpStatus.FORBIDDEN);
    expect(response.headers['set-cookie']).toBeUndefined();
    expect(response.body.error.code).toBe('INVALID_PERMISSION');
  });

  it('requires an instructor Google credential', async () => {
    await request(app.getHttpServer())
      .post('/instructor/auth/google')
      .send({ email: 'member@gmail.com' })
      .expect(HttpStatus.BAD_REQUEST);
    expect(execute).not.toHaveBeenCalled();
  });

  it('rejects an empty body with a validation error', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/google')
      .send({})
      .expect(HttpStatus.BAD_REQUEST);

    expect(execute).not.toHaveBeenCalled();
    expect(response.body.success).toBe(false);
  });

  it('maps an invalid Google credential to 401 INVALID_GOOGLE_CREDENTIAL', async () => {
    execute.mockRejectedValue(
      new AppException(
        ErrorCode.INVALID_GOOGLE_CREDENTIAL,
        HttpStatus.UNAUTHORIZED,
      ),
    );

    const response = await request(app.getHttpServer())
      .post('/auth/google')
      .send({ credential: 'tampered-token' })
      .expect(HttpStatus.UNAUTHORIZED);

    expect(response.body.error.code).toBe('INVALID_GOOGLE_CREDENTIAL');
  });

  it('maps a blocked account to 403 ACCOUNT_BLOCKED with the reason', async () => {
    execute.mockRejectedValue(
      new AppException(ErrorCode.ACCOUNT_BLOCKED, HttpStatus.FORBIDDEN, {
        reason: 'Vi pham noi quy',
      }),
    );

    const response = await request(app.getHttpServer())
      .post('/auth/google')
      .send({ credential: 'any-token' })
      .expect(HttpStatus.FORBIDDEN);

    expect(response.body.error.code).toBe('ACCOUNT_BLOCKED');
    expect(response.body.error.details.reason).toBe('Vi pham noi quy');
  });
});
