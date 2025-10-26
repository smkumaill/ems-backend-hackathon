import { SetMetadata } from '@nestjs/common';

export type RoleRequirement = string | string[];

export const ROLES_KEY = 'roles';

export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);

