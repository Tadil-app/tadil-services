import { OrderStatus } from '@prisma/client';
import { PrismaCourierRepository } from './courier.repository';
import { createMemoryOrderDb } from '../testing/memoryOrderDb';

describe('PrismaCourierRepository retries', () => {
  it('lets the same driver accept the pickup leg twice', async () => {
    const { db, order, history } = createMemoryOrderDb({
      id: 'order-1',
      status: OrderStatus.waitingForCourierAssignement,
    });
    const repository = new PrismaCourierRepository(db as never);

    await expect(repository.acceptAssignment('courier-1', 'order-1', false)).resolves.toBe(true);
    await expect(repository.acceptAssignment('courier-1', 'order-1', false)).resolves.toBe(true);

    expect(order.assignedCourierId).toBe('courier-1');
    expect(order.status).toBe(OrderStatus.waitingForPickupFromCustomer);
    expect(history).toEqual([OrderStatus.waitingForPickupFromCustomer]);
  });

  it('refuses a second driver on the same pickup leg', async () => {
    const { db, history } = createMemoryOrderDb({
      id: 'order-1',
      status: OrderStatus.waitingForCourierAssignement,
    });
    const repository = new PrismaCourierRepository(db as never);

    await expect(repository.acceptAssignment('courier-1', 'order-1', false)).resolves.toBe(true);
    await expect(repository.acceptAssignment('courier-2', 'order-1', false)).resolves.toBe(false);
    expect(history).toHaveLength(1);
  });

  it('lets the same driver accept the return leg twice', async () => {
    const { db, order, history } = createMemoryOrderDb({
      id: 'order-1',
      status: OrderStatus.waitingForReturnCourierAssignement,
    });
    const repository = new PrismaCourierRepository(db as never);

    await expect(repository.acceptAssignment('courier-1', 'order-1', true)).resolves.toBe(true);
    await expect(repository.acceptAssignment('courier-1', 'order-1', true)).resolves.toBe(true);

    expect(order.assignedReturnCourierId).toBe('courier-1');
    expect(order.status).toBe(OrderStatus.waitingForPickupFromTailor);
    expect(history).toEqual([OrderStatus.waitingForPickupFromTailor]);
  });

  it('treats a repeated decline as a no-op', async () => {
    const { db, order } = createMemoryOrderDb({
      id: 'order-1',
      status: OrderStatus.waitingForCourierAssignement,
    });
    const repository = new PrismaCourierRepository(db as never);

    await repository.declineAssignment('courier-1', 'order-1', false);
    await repository.declineAssignment('courier-1', 'order-1', false);

    expect(order.rejectedCourierIds).toEqual(['courier-1']);
    expect(db.order.update).toHaveBeenCalledTimes(1);
  });

  it('lets the assigned driver confirm pickup twice', async () => {
    const { db, order, history } = createMemoryOrderDb({
      id: 'order-1',
      status: OrderStatus.waitingForPickupFromCustomer,
      assignedCourierId: 'courier-1',
    });
    const repository = new PrismaCourierRepository(db as never);

    await expect(repository.confirmPickup('courier-1', 'order-1')).resolves.toBe(true);
    await expect(repository.confirmPickup('courier-1', 'order-1')).resolves.toBe(true);

    expect(order.status).toBe(OrderStatus.waitingForDropoffToTailor);
    expect(history).toEqual([OrderStatus.waitingForDropoffToTailor]);
  });

  it('lets the return driver confirm tailor pickup twice', async () => {
    const { db, order, history } = createMemoryOrderDb({
      id: 'order-1',
      status: OrderStatus.waitingForPickupFromTailor,
      assignedReturnCourierId: 'courier-2',
    });
    const repository = new PrismaCourierRepository(db as never);

    await expect(repository.confirmPickup('courier-2', 'order-1')).resolves.toBe(true);
    await expect(repository.confirmPickup('courier-2', 'order-1')).resolves.toBe(true);

    expect(order.status).toBe(OrderStatus.waitingForDropoffToCustomer);
    expect(history).toEqual([OrderStatus.waitingForDropoffToCustomer]);
  });
});
