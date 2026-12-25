import { PayoutRequest, PendingPayoutRequest, Transaction, WalletDetails } from './wallet.model';

export interface WalletRepository {
  getWalletDetails(userId: string): Promise<WalletDetails>;
  createTransaction(transaction: Transaction): Promise<void>;
  createPayoutRequest(request: PayoutRequest): Promise<void>;
  getPayoutRequestById(id: string): Promise<PayoutRequest | undefined>;
  getPendingPayoutRequest(userId: string): Promise<PayoutRequest | undefined>;
  updatePayoutRequest(request: PayoutRequest): Promise<void>;
  updateUserBalance(userId: string, newBalance: number): Promise<void>;
  /**
   * Credits the wallet once for this earning reference. A retry with the same
   * reference leaves the balance unchanged.
   */
  creditOrderEarning(command: {
    userId: string;
    orderId: string;
    amount: number;
    reference: string;
  }): Promise<void>;
  /**
   * Marks a pending payout fulfilled and debits the wallet in one transaction.
   * `already` when it was already fulfilled. `insufficient` when the balance
   * cannot cover it. `missing` when the request does not exist.
   */
  fulfillPayout(
    payoutRequestId: string
  ): Promise<'fulfilled' | 'already' | 'insufficient' | 'missing' | 'rejected'>;
  /**
   * Marks a pending payout rejected. `already` when it was already rejected.
   */
  rejectPayout(
    payoutRequestId: string
  ): Promise<'rejected' | 'already' | 'fulfilled' | 'missing'>;
  getPendingPayoutRequests(): Promise<PendingPayoutRequest[]>;
}
