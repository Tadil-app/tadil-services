import { ConfirmPaymentUseCase } from '../application/orders/confirmPayment.usecase';
import { OrdersRepository } from '../application/orders.repository';
import { PaymentGateway } from '../application/payment.gateway';

describe('ConfirmPaymentUseCase', () => {
  const order = {
    id: 'order-1',
    customerId: 'customer-1',
    reference: 'TAD-1',
    totalPrice: 100,
    status: 'pending',
  };

  let orders: jest.Mocked<OrdersRepository>;
  let payments: jest.Mocked<PaymentGateway>;
  let useCase: ConfirmPaymentUseCase;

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
      getPayment: jest.fn().mockResolvedValue({
        id: 'pay-1',
        status: 'paid',
        amount: 10000,
        metadata: { order_id: 'order-1' },
      }),
      findPaymentsForOrder: jest.fn(),
    };
    useCase = new ConfirmPaymentUseCase(orders, payments);
  });

  it('places a pending order once the payment matches', async () => {
    await expect(
      useCase.execute({
        paymentId: 'pay-1',
        customerId: 'customer-1',
        orderId: 'order-1',
      })
    ).resolves.toEqual({ orderId: 'order-1', reference: 'TAD-1' });

    expect(orders.transitionStatus).toHaveBeenCalledWith(
      'order-1',
      'pending',
      'waitingForTailorAssignement'
    );
  });

  it('returns the same order when it was already confirmed', async () => {
    orders.getById.mockResolvedValue({
      ...order,
      status: 'waitingForTailorAssignement',
    } as any);

    await expect(
      useCase.execute({
        paymentId: 'pay-1',
        customerId: 'customer-1',
        orderId: 'order-1',
      })
    ).resolves.toEqual({ orderId: 'order-1', reference: 'TAD-1' });

    expect(orders.transitionStatus).not.toHaveBeenCalled();
  });

  it('treats a lost race as success when the other call already placed the order', async () => {
    orders.transitionStatus.mockResolvedValue(false);
    orders.getById
      .mockResolvedValueOnce(order as any)
      .mockResolvedValueOnce({
        ...order,
        status: 'waitingForTailorAssignement',
      } as any);

    await expect(
      useCase.execute({
        paymentId: 'pay-1',
        customerId: 'customer-1',
        orderId: 'order-1',
      })
    ).resolves.toEqual({ orderId: 'order-1', reference: 'TAD-1' });
  });
});
