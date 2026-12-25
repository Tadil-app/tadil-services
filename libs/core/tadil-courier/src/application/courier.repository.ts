export interface CourierRepository {
  /**
   * False when the trip is no longer waiting for a driver or this driver declined it.
   * True when this driver already has the same leg, so a retry succeeds.
   */
  acceptAssignment(courierId: string, orderId: string, isReturn: boolean): Promise<boolean>;
  declineAssignment(courierId: string, orderId: string, isReturn: boolean): Promise<void>;
  /**
   * False unless this driver is assigned to the leg that is waiting for pickup.
   * True when this driver already picked that leg up.
   */
  confirmPickup(courierId: string, orderId: string): Promise<boolean>;
  /** False unless this driver is carrying the order on its current leg. */
  markAsDelivered(courierId: string, orderId: string): Promise<boolean>;
}
