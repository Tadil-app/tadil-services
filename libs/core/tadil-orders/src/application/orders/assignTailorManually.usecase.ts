import {
  InfrastructureException,
  InvalidCommandException,
  ORDER_STATUS,
} from '@tadil-common';
import { OrdersRepository } from '../orders.repository';

export class AssignTailorManuallyUseCase {
  constructor(private readonly _ordersRepository: OrdersRepository) {}

  /**
   * True when this call assigned the tailor. False when the same tailor was
   * already on the order, so the caller can skip a second notification.
   */
  async execute(command: {
    orderId: string;
    tailorId: string;
  }): Promise<boolean> {
    if (!command.orderId || !command.tailorId) {
      throw new InvalidCommandException('Order ID and Tailor ID are required');
    }

    const order = await this._ordersRepository.getById(command.orderId);
    if (!order) {
      throw new InvalidCommandException('Order not found');
    }

    if (
      order.assignedTailorId === command.tailorId &&
      order.status === ORDER_STATUS.WAITING_FOR_COURIER_ASSIGNMENT
    ) {
      return false;
    }

    const canAssign =
      order.status === ORDER_STATUS.PENDING ||
      order.status === ORDER_STATUS.WAITING_FOR_TAILOR_ASSIGNMENT ||
      order.status === ORDER_STATUS.WAITING_FOR_COURIER_ASSIGNMENT;
    if (!canAssign) {
      throw new InvalidCommandException('Order cannot take a tailor assignment');
    }

    try {
      return await this._ordersRepository.assignTailor(
        command.orderId,
        command.tailorId
      );
    } catch (error) {
      if (error instanceof Error)
        throw new InfrastructureException(error.message);
      else throw error;
    }
  }
}
