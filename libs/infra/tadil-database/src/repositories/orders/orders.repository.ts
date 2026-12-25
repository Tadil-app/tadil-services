import { OrdersRepository } from '@tadil-orders';
import { Order } from '@tadil-common';
import { DbClient } from '../../dbClient';
import { OrderStatus, Prisma } from '@prisma/client';

export class PrismaOrdersRepository implements OrdersRepository {
  constructor(private readonly _db: DbClient) {}

  async create(order: Order): Promise<void> {
    try {
      await this._db.order.create({
        data: {
          id: order.id,
          reference: order.reference,
          checkoutKey: order.checkoutKey,
          date: order.date,
          totalPrice: order.totalPrice,
          deliveryFee: order.deliveryFee ?? 0,
          status: order.status as OrderStatus,
          customerId: order.customerId,
          addressId: order.addressId,
          history: {
            create: {
              status: order.status as OrderStatus,
            },
          },
          items: {
            create: order.items.map((item) => ({
              id: item.id,
              price: item.price,
              englishName: item.englishName,
              arabicName: item.arabicName,
              urduName: item.urduName,
              hindiName: item.hindiName,
              bengaliName: item.bengaliName,
              imageFileId: item.imageFileId,
              sections: {
                create: item.sections.map((section: any) => ({
                  id: section.id,
                  englishName: section.englishName,
                  arabicName: section.arabicName,
                  urduName: section.urduName,
                  hindiName: section.hindiName,
                  bengaliName: section.bengaliName,
                  imageFileId: section.imageFileId,
                  coordinates: section.coordinates,
                  alterations: {
                    create: section.alterations.map((alt: any) => ({
                      id: alt.id,
                      englishName: alt.englishName,
                      arabicName: alt.arabicName,
                      urduName: alt.urduName,
                      hindiName: alt.hindiName,
                      bengaliName: alt.bengaliName,
                      price: alt.price,
                      customCoordinates: alt.customCoordinates,
                      customerNote: alt.customerNote || null,
                      customerVoiceMessageFileId:
                        alt.customerVoiceMessageFileId || null,
                      informations: {
                        create: alt.informations.map((info: any) => ({
                          id: info.id,
                          englishName: info.englishName,
                          arabicName: info.arabicName,
                          urduName: info.urduName,
                          hindiName: info.hindiName,
                          bengaliName: info.bengaliName,
                          type: info.type,
                          unit: info.unit,
                          value: info.value,
                          extraDetails: info.extraDetails,
                        })),
                      },
                    })),
                  },
                })),
              },
            })),
          },
          customItems: {
            create: order.customItems.map((item) => ({
              id: item.id,
              price: item.price,
              imageFileId: item.imageFileId,
              alterations: {
                create: item.alterations.map((alt: any) => ({
                  id: alt.id,
                  englishName: alt.englishName,
                  arabicName: alt.arabicName,
                  urduName: alt.urduName,
                  hindiName: alt.hindiName,
                  bengaliName: alt.bengaliName,
                  price: alt.price,
                  customCoordinates: alt.customCoordinates,
                  customerNote: alt.customerNote || null,
                  customerVoiceMessageFileId:
                    alt.customerVoiceMessageFileId || null,
                  informations: {
                    create: alt.informations.map((info: any) => ({
                      id: info.id,
                      englishName: info.englishName,
                      arabicName: info.arabicName,
                      urduName: info.urduName,
                      hindiName: info.hindiName,
                      bengaliName: info.bengaliName,
                      type: info.type,
                      unit: info.unit,
                      value: info.value,
                      extraDetails: info.extraDetails,
                    })),
                  },
                })),
              },
            })),
          },
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002' &&
        order.checkoutKey
      ) {
        const taken = new Error('Checkout key already used');
        (taken as Error & { code: string }).code = 'CHECKOUT_KEY_TAKEN';
        throw taken;
      }
      throw error;
    }
  }

  async getById(id: string): Promise<Order | undefined> {
    const order = await this._db.order.findUnique({
      where: { id },
      include: {
        items: { include: { sections: { include: { alterations: { include: { informations: true } } } } } },
        customItems: { include: { alterations: { include: { informations: true } } } },
      },
    });

    if (!order) return undefined;

    return order as any; // Map appropriately if needed
  }

  async getByCheckoutKey(
    customerId: string,
    checkoutKey: string
  ): Promise<Order | undefined> {
    const order = await this._db.order.findFirst({
      where: { customerId, checkoutKey },
      include: {
        items: { include: { sections: { include: { alterations: { include: { informations: true } } } } } },
        customItems: { include: { alterations: { include: { informations: true } } } },
      },
    });
    if (!order) return undefined;
    return order as any;
  }

  async updateStatus(id: string, status: string): Promise<void> {
    await this._db.order.update({
      where: { id },
      data: {
        status: status as OrderStatus,
        history: {
          create: {
            status: status as OrderStatus,
          },
        },
      },
    });
  }

  async transitionStatus(
    id: string,
    fromStatus: string,
    toStatus: string
  ): Promise<boolean> {
    return this._db.$transaction(async (db) => {
      const result = await db.order.updateMany({
        where: { id, status: fromStatus as OrderStatus },
        data: { status: toStatus as OrderStatus },
      });
      if (result.count === 0) return false;
      await db.orderStatusHistory.create({
        data: { orderId: id, status: toStatus as OrderStatus },
      });
      return true;
    });
  }

  async delete(id: string): Promise<void> {
    await this._db.order.delete({ where: { id } });
  }

  async assignTailor(id: string, tailorId: string): Promise<boolean> {
    return this._db.$transaction(async (db) => {
      const current = await db.order.findUnique({
        where: { id },
        select: { status: true, assignedTailorId: true },
      });
      if (!current) return false;
      if (
        current.assignedTailorId === tailorId &&
        current.status === OrderStatus.waitingForCourierAssignement
      ) {
        return false;
      }

      const allowed =
        current.status === OrderStatus.pending ||
        current.status === OrderStatus.waitingForTailorAssignement ||
        current.status === OrderStatus.waitingForCourierAssignement;
      if (!allowed) return false;

      const result = await db.order.updateMany({
        where: {
          id,
          status: current.status,
          assignedTailorId: current.assignedTailorId,
        },
        data: {
          status: OrderStatus.waitingForCourierAssignement,
          assignedTailorId: tailorId,
        },
      });
      if (result.count === 0) return false;

      await db.orderStatusHistory.create({
        data: {
          orderId: id,
          status: OrderStatus.waitingForCourierAssignement,
        },
      });
      return true;
    });
  }
}
