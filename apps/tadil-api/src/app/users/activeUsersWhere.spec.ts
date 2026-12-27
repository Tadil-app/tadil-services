import { DELETED_ACCOUNT_PHONE_PREFIX, ROLE } from '@tadil-users';
import { activeUsersWhere } from './activeUsersWhere';

describe('activeUsersWhere', () => {
  it('excludes anonymized accounts from the role list', () => {
    expect(activeUsersWhere(ROLE.CUSTOMER)).toEqual({
      role: ROLE.CUSTOMER,
      NOT: {
        phone: { startsWith: DELETED_ACCOUNT_PHONE_PREFIX },
      },
    });
  });

  it('keeps search while still hiding deleted phones', () => {
    expect(activeUsersWhere(ROLE.CUSTOMER, '  05  ')).toEqual({
      role: ROLE.CUSTOMER,
      NOT: {
        phone: { startsWith: DELETED_ACCOUNT_PHONE_PREFIX },
      },
      OR: [
        { firstName: { contains: '05', mode: 'insensitive' } },
        { lastName: { contains: '05', mode: 'insensitive' } },
        { phone: { contains: '05', mode: 'insensitive' } },
      ],
    });
  });
});
