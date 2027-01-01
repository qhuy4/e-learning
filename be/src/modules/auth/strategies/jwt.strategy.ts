import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
// import { User } from '@/modules/users/domain/entity/user.entity'
import { UserOrmEntity } from '@/modules/users/infrastructure/entity/user.orm.entity';
import { UserStatus } from '@/modules/users/domain/enum/user.status';

export interface JwtPayload {
  sub: number;
  type: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly configService: ConfigService,
    // @InjectRepository(User)
    // private readonly userRepository: Repository<User>,
    @InjectRepository(UserOrmEntity)
    private readonly userRepository: Repository<UserOrmEntity>,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>(
        'JWT_SECRET',
        'elearning-jwt-secret-key-2026',
      ),
    });
  }

  async validate(payload: JwtPayload) {
    if (payload.type !== 'access' || !Number.isInteger(payload.sub)) {
      throw new UnauthorizedException('Phiên đăng nhập không hợp lệ.');
    }
    const user = await this.userRepository.findOne({
      where: { id: payload.sub },
    });

    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException(
        'Người dùng không tồn tại hoặc phiên đăng nhập đã hết hạn.',
      );
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      status: user.status,
    };
  }
}
