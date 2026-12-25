import { CreditOrderEarningUseCase } from '../application/usecases/creditOrderEarning.usecase';
import { RequestPayoutUseCase } from '../application/usecases/requestPayout.usecase';
import { FulfillPayoutUseCase } from '../application/usecases/fulfillPayout.usecase';
import { WalletRepository } from '../application/wallet.repository';
import { InvalidCommandException } from '@tadil-common';

jest.mock('uuid', () => ({ v4: () => 'payout-uuid' }));

describe('wallet idempotency', () => {
  let repository: jest.Mocked<WalletRepository>;

  beforeEach(() => {
    repository = {
      getWalletDetails: jest.fn(),
      createTransaction: jest.fn(),
      createPayoutRequest: jest.fn(),
      getPayoutRequestById: jest.fn(),
      getPendingPayoutRequest: jest.fn(),
      updatePayoutRequest: jest.fn(),
      updateUserBalance: jest.fn(),
      creditOrderEarning: jest.fn(),
      fulfillPayout: jest.fn(),
      rejectPayout: jest.fn(),
      getPendingPayoutRequests: jest.fn(),
    };
  });

  it('credits an earning with a stable reference per order leg', async () => {
    const useCase = new CreditOrderEarningUseCase(repository);

    await useCase.execute({
      userId: 'courier-1',
      orderId: 'order-1',
      amount: 7.5,
      leg: 'pickup',
    });

    expect(repository.creditOrderEarning).toHaveBeenCalledWith({
      userId: 'courier-1',
      orderId: 'order-1',
      amount: 7.5,
      reference: 'ERN-order-1-pickup',
    });
  });

  it('treats a repeated payout request of the same amount as success', async () => {
    repository.getPendingPayoutRequest.mockResolvedValue({
      id: 'payout-1',
      userId: 'user-1',
      amount: 50,
      status: 'PENDING',
      date: '2026-12-25T12:00:00.000Z',
    });
    const useCase = new RequestPayoutUseCase(repository);

    await expect(
      useCase.execute({ userId: 'user-1', amount: 50 })
    ).resolves.toBeUndefined();

    expect(repository.createPayoutRequest).not.toHaveBeenCalled();
  });

  it('rejects a second pending payout of a different amount', async () => {
    repository.getPendingPayoutRequest.mockResolvedValue({
      id: 'payout-1',
      userId: 'user-1',
      amount: 50,
      status: 'PENDING',
      date: '2026-12-25T12:00:00.000Z',
    });
    const useCase = new RequestPayoutUseCase(repository);

    await expect(
      useCase.execute({ userId: 'user-1', amount: 20 })
    ).rejects.toThrow(InvalidCommandException);
  });

  it('does not debit again when fulfill is retried', async () => {
    repository.fulfillPayout.mockResolvedValue('already');
    const useCase = new FulfillPayoutUseCase(repository);

    await expect(useCase.execute('payout-1')).resolves.toBeUndefined();
  });
});
