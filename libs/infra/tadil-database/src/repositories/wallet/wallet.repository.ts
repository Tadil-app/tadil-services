import { PayoutRequest, PendingPayoutRequest, Transaction, WalletDetails, WalletRepository } from '@tadil-wallet';
import { DbClient } from '../../dbClient';
import { PayoutStatus, Prisma, TransactionType } from '@prisma/client';
import { v4 as uuid } from 'uuid';

export class PrismaWalletRepository implements WalletRepository {
  constructor(private readonly _db: DbClient) {}

  async getWalletDetails(userId: string): Promise<WalletDetails> {
    const user = await this._db.user.findUnique({
      where: { id: userId },
      include: {
        transactions: { orderBy: { date: 'desc' } },
        payoutRequests: { orderBy: { date: 'desc' } },
      },
    });

    if (!user) {
      throw new Error('User not found');
    }

    return {
      balance: user.walletBalance,
      transactions: user.transactions.map((t) => ({
        ...t,
        type: t.type as any,
        date: t.date.toISOString(),
        orderId: t.orderId ?? undefined,
      })),
      payoutRequests: user.payoutRequests.map((r) => ({
        ...r,
        status: r.status as any,
        date: r.date.toISOString(),
      })),
    };
  }

  async createTransaction(transaction: Transaction): Promise<void> {
    await this._db.transaction.create({
      data: {
        id: transaction.id,
        reference: transaction.reference,
        amount: transaction.amount,
        type: transaction.type as TransactionType,
        date: new Date(transaction.date),
        userId: transaction.userId,
        orderId: transaction.orderId,
      },
    });
  }

  async createPayoutRequest(request: PayoutRequest): Promise<void> {
    await this._db.payoutRequest.create({
      data: {
        id: request.id,
        amount: request.amount,
        status: request.status as PayoutStatus,
        date: new Date(request.date),
        userId: request.userId,
      },
    });
  }

  async getPayoutRequestById(id: string): Promise<PayoutRequest | undefined> {
    const r = await this._db.payoutRequest.findUnique({
      where: { id },
    });
    if (!r) return undefined;
    return {
      ...r,
      status: r.status as any,
      date: r.date.toISOString(),
    };
  }

  async getPendingPayoutRequest(
    userId: string
  ): Promise<PayoutRequest | undefined> {
    const r = await this._db.payoutRequest.findFirst({
      where: { userId, status: PayoutStatus.PENDING },
      orderBy: { date: 'desc' },
    });
    if (!r) return undefined;
    return {
      ...r,
      status: r.status as any,
      date: r.date.toISOString(),
    };
  }

  async updatePayoutRequest(request: PayoutRequest): Promise<void> {
    await this._db.payoutRequest.update({
      where: { id: request.id },
      data: {
        status: request.status as PayoutStatus,
      },
    });
  }

  async updateUserBalance(userId: string, newBalance: number): Promise<void> {
    await this._db.user.update({
      where: { id: userId },
      data: {
        walletBalance: newBalance,
      },
    });
  }

  async creditOrderEarning(command: {
    userId: string;
    orderId: string;
    amount: number;
    reference: string;
  }): Promise<void> {
    try {
      await this._db.$transaction(async (db) => {
        await db.transaction.create({
          data: {
            id: uuid(),
            reference: command.reference,
            amount: command.amount,
            type: TransactionType.EARNING,
            userId: command.userId,
            orderId: command.orderId,
          },
        });
        await db.user.update({
          where: { id: command.userId },
          data: { walletBalance: { increment: command.amount } },
        });
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return;
      }
      throw error;
    }
  }

  async fulfillPayout(
    payoutRequestId: string
  ): Promise<'fulfilled' | 'already' | 'insufficient' | 'missing' | 'rejected'> {
    return this._db.$transaction(async (db) => {
      const request = await db.payoutRequest.findUnique({
        where: { id: payoutRequestId },
      });
      if (!request) return 'missing';
      if (request.status === PayoutStatus.FULFILLED) return 'already';
      if (request.status === PayoutStatus.REJECTED) return 'rejected';

      const claimed = await db.payoutRequest.updateMany({
        where: { id: payoutRequestId, status: PayoutStatus.PENDING },
        data: { status: PayoutStatus.FULFILLED },
      });
      if (claimed.count === 0) {
        const current = await db.payoutRequest.findUnique({
          where: { id: payoutRequestId },
        });
        if (current?.status === PayoutStatus.FULFILLED) return 'already';
        if (current?.status === PayoutStatus.REJECTED) return 'rejected';
        return 'missing';
      }

      const debited = await db.user.updateMany({
        where: {
          id: request.userId,
          walletBalance: { gte: request.amount },
        },
        data: { walletBalance: { decrement: request.amount } },
      });
      if (debited.count === 0) {
        throw new Error('INSUFFICIENT_BALANCE');
      }

      await db.transaction.create({
        data: {
          id: uuid(),
          reference: `PAY-${payoutRequestId}`,
          amount: request.amount,
          type: TransactionType.PAYOUT,
          userId: request.userId,
        },
      });
      return 'fulfilled';
    }).catch((error) => {
      if (error instanceof Error && error.message === 'INSUFFICIENT_BALANCE') {
        return 'insufficient';
      }
      throw error;
    });
  }

  async rejectPayout(
    payoutRequestId: string
  ): Promise<'rejected' | 'already' | 'fulfilled' | 'missing'> {
    const request = await this._db.payoutRequest.findUnique({
      where: { id: payoutRequestId },
    });
    if (!request) return 'missing';
    if (request.status === PayoutStatus.REJECTED) return 'already';
    if (request.status === PayoutStatus.FULFILLED) return 'fulfilled';

    const claimed = await this._db.payoutRequest.updateMany({
      where: { id: payoutRequestId, status: PayoutStatus.PENDING },
      data: { status: PayoutStatus.REJECTED },
    });
    if (claimed.count === 0) {
      const current = await this._db.payoutRequest.findUnique({
        where: { id: payoutRequestId },
      });
      if (current?.status === PayoutStatus.REJECTED) return 'already';
      if (current?.status === PayoutStatus.FULFILLED) return 'fulfilled';
      return 'missing';
    }
    return 'rejected';
  }

  async getPendingPayoutRequests(): Promise<PendingPayoutRequest[]> {
    const requests = await this._db.payoutRequest.findMany({
      where: { status: PayoutStatus.PENDING },
      orderBy: { date: 'desc' },
      include: {
        user: {
          select: { id: true, firstName: true, lastName: true, phone: true },
        },
      },
    });
    return requests.map((r) => ({
      id: r.id,
      amount: r.amount,
      status: r.status as any,
      date: r.date.toISOString(),
      userId: r.userId,
      user: r.user,
    }));
  }
}
