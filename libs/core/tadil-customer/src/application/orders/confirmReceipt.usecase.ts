import {
  InfrastructureException,
  InvalidCommandException,
  ORDER_STATUS,
  PlatformSettings,
  tailorPayout,
} from '@tadil-common';
import { CustomerRepository } from '../customer.repository';
import { CreditOrderEarningUseCase } from '@tadil-wallet';
import { OrdersRepository } from '@tadil-orders';
import { UsersRepository } from '@tadil-users';

export class ConfirmReceiptUseCase {
  constructor(
    private readonly _customerRepository: CustomerRepository,
    private readonly _ordersRepository: OrdersRepository,
    private readonly _usersRepository: UsersRepository,
    private readonly _creditOrderEarningUseCase: CreditOrderEarningUseCase
  ) {}

  /**
   * False when the order isn't this customer's or isn't out for delivery to
   * them. A repeated request on an already closed order succeeds and credits
   * only the earnings that are still missing.
   */
  async execute(command: {
    customerId: string;
    orderId: string;
    settings: PlatformSettings;
  }): Promise<boolean> {
    if (!command.customerId || !command.orderId) {
      throw new InvalidCommandException('Customer ID and Order ID are required');
    }

    try {
      const closed = await this._customerRepository.confirmReceipt(
        command.customerId,
        command.orderId
      );

      const order = await this._ordersRepository.getById(command.orderId);
      if (!order || order.customerId !== command.customerId) return false;

      if (!closed && order.status !== ORDER_STATUS.DONE) return false;

      await this._creditEarnings(order, command.settings);
      return true;
    } catch (error) {
      if (error instanceof Error)
        throw new InfrastructureException(error.message);
      else throw error;
    }
  }

  private async _creditEarnings(
    order: {
      id: string;
      totalPrice: number;
      deliveryFee?: number;
      assignedTailorId?: string;
      assignedCourierId?: string;
      assignedReturnCourierId?: string;
    },
    settings: PlatformSettings
  ): Promise<void> {
    const itemsTotal = order.totalPrice - (order.deliveryFee ?? 0);
    if (order.assignedTailorId) {
      const tailor = await this._usersRepository.getUserById(order.assignedTailorId);
      if (tailor) {
        await this._creditOrderEarningUseCase.execute({
          userId: tailor.id,
          orderId: order.id,
          amount: tailorPayout(itemsTotal, tailor.commissionRate, settings),
          leg: 'tailor',
        });
      }
    }

    if (order.assignedCourierId) {
      await this._creditOrderEarningUseCase.execute({
        userId: order.assignedCourierId,
        orderId: order.id,
        amount: settings.courierBasePayout,
        leg: 'pickup',
      });
    }
    if (order.assignedReturnCourierId) {
      await this._creditOrderEarningUseCase.execute({
        userId: order.assignedReturnCourierId,
        orderId: order.id,
        amount: settings.courierBasePayout,
        leg: 'return',
      });
    }
  }
}
