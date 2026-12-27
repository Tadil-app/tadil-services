import { DELETED_ACCOUNT_PHONE_PREFIX, type RoleType } from '@tadil-users';

/** Admin lists hide accounts the owner deleted (phone rewritten to deleted-{id}). */
export function activeUsersWhere(role: RoleType, term?: string) {
  const search = term?.trim();
  return {
    role,
    NOT: {
      phone: { startsWith: DELETED_ACCOUNT_PHONE_PREFIX },
    },
    ...(search
      ? {
          OR: [
            { firstName: { contains: search, mode: 'insensitive' as const } },
            { lastName: { contains: search, mode: 'insensitive' as const } },
            { phone: { contains: search, mode: 'insensitive' as const } },
          ],
        }
      : {}),
  };
}
