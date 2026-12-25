import {
  InfrastructureException,
  InvalidCommandException,
} from '@tadil-common';
import { WalletRepository } from '../wallet.repository';

export type EarningLeg = 'tailor' | 'pickup' | 'return';

export class CreditOrderEarningUseCase {
  constructor(private readonly _walletRepository: WalletRepository) {}

  async execute(command: {
    userId: string;
    orderId: string;
    amount: number; // SAR to add to the wallet
    leg: EarningLeg;
  }): Promise<void> {
    if (!command.userId || !command.orderId || !(command.amount >= 0) || !command.leg) {
      throw new InvalidCommandException('Valid User ID, Order ID and amount are required');
    }
    if (command.amount === 0) return;

    try {
      await this._walletRepository.creditOrderEarning({
        userId: command.userId,
        orderId: command.orderId,
        amount: command.amount,
        // Same order, same person, same trip: a retry cannot pay twice.
        // A driver who did both trips still gets two references.
        reference: `ERN-${command.orderId}-${command.leg}`,
      });
    } catch (error) {
      if (error instanceof Error)
        throw new InfrastructureException(error.message);
      else throw error;
    }
  }
}
