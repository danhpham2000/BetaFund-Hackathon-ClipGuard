import { SetMetadata } from '@nestjs/common';

export const REQUIRED_ROLES_KEY = 'required_roles';

export const RequireRoles = (...roles: Array<'manager' | 'worker'>) => SetMetadata(REQUIRED_ROLES_KEY, roles);
