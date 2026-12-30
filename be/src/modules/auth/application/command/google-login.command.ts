import { UserRole } from '@/modules/users/domain/enum/user.role';

export class GoogleLoginCommand {
  constructor(
    public readonly credential: string,
    public readonly allowedRoles: readonly UserRole[],
  ) {}
}
