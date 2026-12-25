import { ReconcilePendingOrderUseCase } from '../application/orders/reconcilePendingOrder.usecase';
import { OrdersRepository } from '../application/orders.repository';
import { PaymentGateway } from '../application/payment.gateway';

describe('ReconcilePendingOrderUseCase', () => {
  const now = Date.parse('2026-12-25T12:00:00.000Z');
  const order = {
    id: 'order-1',
    customerId: 'customer-1',
    totalPrice: 100,
    status: 'pending',
    date: '2026-12-25T11:50:00.000Z',
  };

  let orders: jest.Mocked<OrdersRepository>;
  let payments: jest.Mocked<PaymentGateway>;
  let useCase: ReconcilePendingOrderUseCase;

  beforeEach(() => {
    orders = {
      create: jest.fn(),
      getById: jest.fn().mockResolvedValue(order),
      getByCheckoutKey: jest.fn(),
      updateStatus: jest.fn(),
      transitionStatus: jest.fn().mockResolvedValue(true),
      assignTailor: jest.fn(),
      delete: jest.fn(),
    };
    payments = {
      getPayment: jest.fn(),
      findPaymentsForOrder: jest.fn().mockResolvedValue([]),
    };
    useCase = new ReconcilePendingOrderUseCase(orders, payments, () => now);
  });

  it('keeps a brand-new checkout when Moyasar still lists no payment', async () => {
    orders.getById.mockResolvedValue({
      ...order,
      date: '2026-12-25T11:59:00.000Z',
    } as any);

    await expect(
      useCase.execute({ orderId: 'order-1', customerId: 'customer-1' })
    ).resolves.toBe('pending');

    expect(orders.delete).not.toHaveBeenCalled();
  });

  it('drops an unpaid checkout once the empty-list grace has passed', async () => {
    await expect(
      useCase.execute({ orderId: 'order-1', customerId: 'customer-1' })
    ).resolves.toBe('abandoned');

    expect(orders.delete).toHaveBeenCalledWith('order-1');
  });

  it('places the order when a matching paid payment is listed', async () => {
    payments.findPaymentsForOrder.mockResolvedValue([
      { id: 'pay-1', status: 'paid', amount: 10000 },
    ]);

    await expect(
      useCase.execute({ orderId: 'order-1', customerId: 'customer-1' })
    ).resolves.toBe('confirmed');

    expect(orders.transitionStatus).toHaveBeenCalledWith(
      'order-1',
      'pending',
      'waitingForTailorAssignement'
    );
  });
});
