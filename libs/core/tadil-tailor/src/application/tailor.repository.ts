export interface TailorRepository {
  /**
   * False when the order is no longer open to tailors or this tailor declined it.
   * True when this tailor already has the order, so a retry succeeds.
   */
  acceptOrder(tailorId: string, orderId: string): Promise<boolean>;
  declineOrder(tailorId: string, orderId: string): Promise<void>;
  confirmReceipt(tailorId: string, orderId: string): Promise<boolean>;
  /**
   * False unless the order is in progress with this tailor.
   * True when this tailor already marked it ready.
   */
  markReady(tailorId: string, orderId: string): Promise<boolean>;
}
