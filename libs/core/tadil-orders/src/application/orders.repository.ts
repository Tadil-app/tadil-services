import { Order } from '@tadil-common';

export interface OrdersRepository {
  create(order: Order): Promise<void>;
  getById(id: string): Promise<Order | undefined>;
  getByCheckoutKey(
    customerId: string,
    checkoutKey: string
  ): Promise<Order | undefined>;
  updateStatus(id: string, status: string): Promise<void>;
  /**
   * Moves the order only when it is still in `fromStatus`. False when another
   * call already moved it, so a retry cannot append a second history row.
   */
  transitionStatus(
    id: string,
    fromStatus: string,
    toStatus: string
  ): Promise<boolean>;
  /**
   * Assigns the tailor when the order can still take one. False when this
   * tailor is already on the order, so a retry does not notify again.
   */
  assignTailor(id: string, tailorId: string): Promise<boolean>;
  delete(id: string): Promise<void>;
}
