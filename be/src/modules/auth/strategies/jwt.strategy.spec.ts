import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { UserRole } from '@/modules/users/domain/enum/user.role';
import { UserStatus } from '@/modules/users/domain/enum/user.status';
import { UserOrmEntity } from '@/modules/users/infrastructure/entity/user.orm.entity';
import { JwtStrategy } from './jwt.strategy';

describe('JWT access checks', () => {
  const findOne = jest.fn();
  const strategy = new JwtStrategy(new ConfigService({ JWT_SECRET: 'test' }), {
    findOne,
  } as unknown as Repository<UserOrmEntity>);
  const payload = { type: 'access', sub: 42 };

  it('reads current permissions and rejects a subsequently blocked user', async () => {
    const user = {
      id: 42,
      role: UserRole.INSTRUCTOR,
      status: UserStatus.ACTIVE,
    };
    findOne
      .mockResolvedValueOnce(user)
      .mockResolvedValueOnce({ ...user, role: UserRole.STUDENT })
      .mockResolvedValueOnce({ ...user, status: UserStatus.BLOCKED });
    await expect(strategy.validate(payload)).resolves.toMatchObject(user);
    await expect(strategy.validate(payload)).resolves.toMatchObject({
      role: UserRole.STUDENT,
    });
    await expect(strategy.validate(payload)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it.each(['refresh', 'password-reset', 'email-verification'])(
    'rejects %s as an access token',
    async (type) => {
      findOne.mockResolvedValue({
        id: 42,
        role: UserRole.INSTRUCTOR,
        status: UserStatus.ACTIVE,
      });
      await expect(strategy.validate({ type, sub: 42 })).rejects.toThrow(
        UnauthorizedException,
      );
    },
  );
});
