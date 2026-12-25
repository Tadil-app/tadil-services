import { CreateOrderUseCase } from '../application/orders/createOrder.usecase';
import { OrdersRepository } from '../application/orders.repository';

jest.mock('uuid', () => ({ v4: () => 'order-uuid' }));

const settings = {
  freeDeliveryThreshold: 0,
  courierBasePayout: 7.5,
  tailorCommissionRate: 60,
  tadilCommissionRate: 27,
  courierCommissionRate: 13,
};

describe('CreateOrderUseCase', () => {
  let repository: jest.Mocked<OrdersRepository>;
  let useCase: CreateOrderUseCase;

  beforeEach(() => {
    repository = {
      create: jest.fn(),
      getById: jest.fn(),
      getByCheckoutKey: jest.fn(),
      updateStatus: jest.fn(),
      transitionStatus: jest.fn(),
      assignTailor: jest.fn(),
      delete: jest.fn(),
    };
    useCase = new CreateOrderUseCase(repository);
  });

  it('returns the existing order when the checkout key was already used', async () => {
    const existing = { id: 'order-1', checkoutKey: 'chk-1' };
    repository.getByCheckoutKey.mockResolvedValue(existing as any);

    await expect(
      useCase.execute({
        customerId: 'customer-1',
        addressId: 'address-1',
        items: [{ price: 100 }],
        customItems: [],
        settings,
        checkoutKey: 'chk-1',
      })
    ).resolves.toBe(existing);

    expect(repository.create).not.toHaveBeenCalled();
  });

  it('returns the winner when two creates race on the same checkout key', async () => {
    const existing = { id: 'order-1', checkoutKey: 'chk-1' };
    repository.getByCheckoutKey
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(existing as any);
    const taken = new Error('Checkout key already used') as Error & { code: string };
    taken.code = 'CHECKOUT_KEY_TAKEN';
    repository.create.mockRejectedValue(taken);

    await expect(
      useCase.execute({
        customerId: 'customer-1',
        addressId: 'address-1',
        items: [{ price: 100 }],
        customItems: [],
        settings,
        checkoutKey: 'chk-1',
      })
    ).resolves.toBe(existing);
  });
});
