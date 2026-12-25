import { TailorRepository } from '@tadil-tailor';
import { DbClient } from '../../dbClient';
import { OrderStatus, Prisma } from '@prisma/client';

export class PrismaTailorRepository implements TailorRepository {
  constructor(private readonly _db: DbClient) {}

  async acceptOrder(tailorId: string, orderId: string): Promise<boolean> {
    // One conditional write: of two tailors accepting at once, only one wins.
    const accepted = await this._transition(
      orderId,
      {
        status: OrderStatus.waitingForTailorAssignement,
        assignedTailorId: null,
        rejectedTailors: { none: { id: tailorId } },
      },
      OrderStatus.waitingForCourierAssignement,
      { assignedTailorId: tailorId }
    );
    if (accepted) return true;
    return this._assignedToTailor(tailorId, orderId);
  }

  async declineOrder(tailorId: string, orderId: string): Promise<void> {
    const alreadyDeclined = await this._db.order.findFirst({
      where: { id: orderId, rejectedTailors: { some: { id: tailorId } } },
      select: { id: true },
    });
    if (alreadyDeclined) return;

    await this._db.order.update({
      where: {
        id: orderId,
      },
      data: {
        rejectedTailors: {
          connect: [{ id: tailorId }],
        },
      },
    });
  }

  async confirmReceipt(tailorId: string, orderId: string): Promise<boolean> {
    const confirmed = await this._transition(
      orderId,
      {
        assignedTailorId: tailorId,
        status: OrderStatus.waitingForDropoffToTailor,
      },
      OrderStatus.inProgress
    );
    if (confirmed) return true;
    return this._tailorOrderIn(tailorId, orderId, [
      OrderStatus.inProgress,
      OrderStatus.waitingForReturnCourierAssignement,
      OrderStatus.waitingForPickupFromTailor,
      OrderStatus.waitingForDropoffToCustomer,
      OrderStatus.done,
    ]);
  }

  async markReady(tailorId: string, orderId: string): Promise<boolean> {
    const ready = await this._transition(
      orderId,
      {
        assignedTailorId: tailorId,
        status: OrderStatus.inProgress,
      },
      OrderStatus.waitingForReturnCourierAssignement
    );
    if (ready) return true;
    return this._tailorOrderIn(tailorId, orderId, [
      OrderStatus.waitingForReturnCourierAssignement,
      OrderStatus.waitingForPickupFromTailor,
      OrderStatus.waitingForDropoffToCustomer,
      OrderStatus.done,
    ]);
  }

  private async _assignedToTailor(tailorId: string, orderId: string): Promise<boolean> {
    const order = await this._db.order.findFirst({
      where: { id: orderId, assignedTailorId: tailorId },
      select: { id: true },
    });
    return !!order;
  }

  private async _tailorOrderIn(
    tailorId: string,
    orderId: string,
    statuses: OrderStatus[]
  ): Promise<boolean> {
    const order = await this._db.order.findFirst({
      where: { id: orderId, assignedTailorId: tailorId, status: { in: statuses } },
      select: { id: true },
    });
    return !!order;
  }

  /** Moves the order to `status` only if it still matches `where`. */
  private async _transition(
    orderId: string,
    where: Prisma.OrderWhereInput,
    status: OrderStatus,
    data: { assignedTailorId?: string } = {}
  ): Promise<boolean> {
    return this._db.$transaction(async (db) => {
      const result = await db.order.updateMany({
        where: { ...where, id: orderId },
        data: { ...data, status },
      });
      if (result.count === 0) return false;

      await db.orderStatusHistory.create({
        data: { orderId, status },
      });
      return true;
    });
  }
}
