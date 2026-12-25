import {
  InfrastructureException,
  InvalidCommandException,
} from '@tadil-common';
import { WalletRepository } from '../wallet.repository';

export class FulfillPayoutUseCase {
  constructor(private readonly _walletRepository: WalletRepository) {}

  async execute(payoutRequestId: string): Promise<void> {
    try {
      const result = await this._walletRepository.fulfillPayout(payoutRequestId);
      if (result === 'missing') {
        throw new InvalidCommandException('Payout request not found');
      }
      if (result === 'rejected') {
        throw new InvalidCommandException('Payout request is already processed');
      }
      if (result === 'insufficient') {
        throw new InvalidCommandException('User no longer has sufficient balance');
      }
      // `fulfilled` and `already` are both success: a retry must not debit again.
    } catch (error) {
      if (error instanceof InvalidCommandException) throw error;
      if (error instanceof Error)
        throw new InfrastructureException(error.message);
      else throw error;
    }
  }
}
