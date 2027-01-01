import { UserRole } from '@/modules/users/domain/enum/user.role';

export class RefreshTokenCommand {
  constructor(
    public readonly refreshToken: string,
    public readonly allowedRoles: readonly UserRole[],
  ) {}
}
