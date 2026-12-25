import {
  InfrastructureException,
  InvalidCommandException,
} from '@tadil-common';
import { WalletRepository } from '../wallet.repository';

export class RejectPayoutUseCase {
  constructor(private readonly _walletRepository: WalletRepository) {}

  async execute(payoutRequestId: string): Promise<void> {
    try {
      const result = await this._walletRepository.rejectPayout(payoutRequestId);
      if (result === 'missing') {
        throw new InvalidCommandException('Payout request not found');
      }
      if (result === 'fulfilled') {
        throw new InvalidCommandException('Payout request is already processed');
      }
      // `rejected` and `already` are both success.
    } catch (error) {
      if (error instanceof InvalidCommandException) throw error;
      if (error instanceof Error)
        throw new InfrastructureException(error.message);
      else throw error;
    }
  }
}
