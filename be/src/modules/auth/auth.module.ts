import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
// import { User } from '@/modules/users/entities/user.entity';
import { AuthService } from '@/modules/auth/auth.service';
import { AuthController } from '@/modules/auth/auth.controller';
import { MailService } from '@/modules/auth/services/mail.service';
import { JwtStrategy } from '@/modules/auth/strategies/jwt.strategy';
import { AdminAuthController } from '@/modules/auth/presentation/controllers/admin-auth.controller';
import { InstructorAuthController } from '@/modules/auth/presentation/controllers/instructor-auth.controller';
import { UserAuthController } from '@/modules/auth/presentation/controllers/user-auth.controller';
// import { TokenService } from '@/modules/auth/service/token.service';
import { TokenService } from '@/common/service/token.service';
import { LoginHandler } from '@/modules/auth/application/command-handler/login.handler';
import { CqrsModule } from '@nestjs/cqrs';
import { UserModule } from '@/modules/users/user.module';
import { UsersController } from '@/modules/users/presentation/user.controller';
import { RegisterHandler } from '@/modules/auth/application/command-handler/register.handler';
// import { PasswordService } from '@/modules/auth/service/password.service';
import { UserOrmEntity } from '@/modules/users/infrastructure/entity/user.orm.entity';
import { PasswordService } from '@/common/service/password.service';
import { ServiceModule } from '@/common/service/service.module';
import { RefreshSession } from '@/modules/auth/infrastructure/refresh-session.entity';
import { RefreshSessionRepository } from '@/modules/auth/infrastructure/repository/refresh-session.repository';
import { RefreshTokenHandler } from '@/modules/auth/application/command-handler/refresh-token.handler';
import { LogoutHandler } from '@/modules/auth/application/command-handler/logout.handler';
import { GoogleLoginHandler } from '@/modules/auth/application/command-handler/google-login.handler';
import { AuthSecurityController } from '@/modules/auth/presentation/controllers/auth-security.controller';
import { PasswordRecoveryService } from '@/modules/auth/services/password-recovery.service';
import { GoogleAuthService } from '@/modules/auth/services/google-auth.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([UserOrmEntity, RefreshSession]),
    PassportModule.register({ defaultStrategy: 'jwt' }),
    UserModule,
    CqrsModule,
    ServiceModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>(
          'JWT_SECRET',
          'elearning-jwt-secret-key-2026',
        ),
        signOptions: {
          expiresIn: '7d',
        },
      }),
    }),
  ],
  controllers: [
    AuthController,
    AdminAuthController,
    InstructorAuthController,
    UserAuthController,
    UsersController,
    AuthSecurityController,
  ],
  providers: [
    AuthService,
    MailService,
    PasswordRecoveryService,
    JwtStrategy,
    TokenService,
    LoginHandler,
    RegisterHandler,
    PasswordService,
    RefreshSessionRepository,
    RefreshTokenHandler,
    LogoutHandler,
    GoogleLoginHandler,
    GoogleAuthService,
  ],
  exports: [AuthService, MailService, JwtModule, PassportModule],
})
export class AuthModule {}
