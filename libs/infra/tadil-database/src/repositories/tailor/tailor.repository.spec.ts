import { OrderStatus } from '@prisma/client';
import { PrismaTailorRepository } from './tailor.repository';
import { createMemoryOrderDb } from '../testing/memoryOrderDb';

describe('PrismaTailorRepository retries', () => {
  it('lets the same tailor accept twice and writes history once', async () => {
    const { db, order, history } = createMemoryOrderDb({
      id: 'order-1',
      status: OrderStatus.waitingForTailorAssignement,
    });
    const repository = new PrismaTailorRepository(db as never);

    await expect(repository.acceptOrder('tailor-1', 'order-1')).resolves.toBe(true);
    await expect(repository.acceptOrder('tailor-1', 'order-1')).resolves.toBe(true);

    expect(order.assignedTailorId).toBe('tailor-1');
    expect(order.status).toBe(OrderStatus.waitingForCourierAssignement);
    expect(history).toEqual([OrderStatus.waitingForCourierAssignement]);
  });

  it('refuses a second tailor after the order is taken', async () => {
    const { db, history } = createMemoryOrderDb({
      id: 'order-1',
      status: OrderStatus.waitingForTailorAssignement,
    });
    const repository = new PrismaTailorRepository(db as never);

    await expect(repository.acceptOrder('tailor-1', 'order-1')).resolves.toBe(true);
    await expect(repository.acceptOrder('tailor-2', 'order-1')).resolves.toBe(false);
    expect(history).toHaveLength(1);
  });

  it('treats a repeated decline as a no-op', async () => {
    const { db, order } = createMemoryOrderDb({
      id: 'order-1',
      status: OrderStatus.waitingForTailorAssignement,
    });
    const repository = new PrismaTailorRepository(db as never);

    await repository.declineOrder('tailor-1', 'order-1');
    await repository.declineOrder('tailor-1', 'order-1');

    expect(order.rejectedTailorIds).toEqual(['tailor-1']);
    expect(db.order.update).toHaveBeenCalledTimes(1);
  });

  it('lets the assigned tailor confirm receipt twice', async () => {
    const { db, order, history } = createMemoryOrderDb({
      id: 'order-1',
      status: OrderStatus.waitingForDropoffToTailor,
      assignedTailorId: 'tailor-1',
    });
    const repository = new PrismaTailorRepository(db as never);

    await expect(repository.confirmReceipt('tailor-1', 'order-1')).resolves.toBe(true);
    await expect(repository.confirmReceipt('tailor-1', 'order-1')).resolves.toBe(true);

    expect(order.status).toBe(OrderStatus.inProgress);
    expect(history).toEqual([OrderStatus.inProgress]);
  });

  it('lets the assigned tailor mark ready twice', async () => {
    const { db, order, history } = createMemoryOrderDb({
      id: 'order-1',
      status: OrderStatus.inProgress,
      assignedTailorId: 'tailor-1',
    });
    const repository = new PrismaTailorRepository(db as never);

    await expect(repository.markReady('tailor-1', 'order-1')).resolves.toBe(true);
    await expect(repository.markReady('tailor-1', 'order-1')).resolves.toBe(true);

    expect(order.status).toBe(OrderStatus.waitingForReturnCourierAssignement);
    expect(history).toEqual([OrderStatus.waitingForReturnCourierAssignement]);
  });
});
