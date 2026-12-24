// uuid ships ESM only, which this jest setup does not transform.
jest.mock('uuid', () => ({ v4: () => 'uuid' }));

import * as jwt from 'jsonwebtoken';
import { ROLE, LOGIN_REQUEST_STATUS } from '@tadil-users';
import { LoginUseCase } from '../application/login.usecase';

const HOUR = 60 * 60;

function approvalFrom(secondsAgo: number): string {
  const iat = Math.floor(Date.now() / 1000) - secondsAgo;
  return jwt.sign({ sub: 'tailor-1', iat }, 'secret', { expiresIn: '30d' });
}

describe('LoginUseCase approval', () => {
  const tailor = {
    id: 'tailor-1',
    phone: '0500000000',
    firstName: 'A',
    lastName: 'B',
    role: ROLE.TAILOR,
    loginRequestStatus: LOGIN_REQUEST_STATUS.APPROVED,
    loginToken: approvalFrom(HOUR),
  };

  it('spends the approval on one login so the next login asks again', async () => {
    const repo = {
      getUserByPhone: jest.fn().mockResolvedValue(tailor),
      updateUser: jest.fn().mockResolvedValue(undefined),
    };
    const useCase = new LoginUseCase(repo as any, 'secret');

    const first = await useCase.execute(tailor.phone);
    expect(first.status).toBe('authenticated');
    // null, not undefined: Prisma skips undefined fields on update.
    expect(repo.updateUser).toHaveBeenCalledWith(
      expect.objectContaining({ loginToken: null, loginRequestStatus: null })
    );

    repo.getUserByPhone.mockResolvedValue({ ...tailor, loginToken: null, loginRequestStatus: null });
    const second = await useCase.execute(tailor.phone);
    expect(second.status).toBe('pending');
  });

  it.each([
    ['older than 24 hours', approvalFrom(25 * HOUR)],
    ['unreadable', 'not-a-jwt'],
  ])('asks the admin again when the approval is %s', async (_label, loginToken) => {
    const repo = {
      getUserByPhone: jest.fn().mockResolvedValue({ ...tailor, loginToken }),
      updateUser: jest.fn().mockResolvedValue(undefined),
    };
    const useCase = new LoginUseCase(repo as any, 'secret');

    const result = await useCase.execute(tailor.phone);

    expect(result.status).toBe('pending');
    expect(result.token).toBeUndefined();
    expect(repo.updateUser).toHaveBeenCalledWith(
      expect.objectContaining({
        loginToken: null,
        loginRequestStatus: LOGIN_REQUEST_STATUS.PENDING,
      })
    );
  });
});
