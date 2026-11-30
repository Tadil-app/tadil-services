import { DbClient } from '@tadil-database';
import { isDeletedAccountPhone } from '@tadil-users';
import {
  chatPushText,
  type ChatMessageKind,
  type ChatPushEvent,
} from './messages';
import type { PushSender } from './push.sender';

export type ChatChannel = 'TAILOR' | 'COURIER' | 'TAILOR_COURIER';

export interface ChatOrderParticipants {
  customerId: string;
  assignedTailorId: string | null;
  assignedCourierId: string | null;
  assignedReturnCourierId: string | null;
}

export interface ChatPushCommand {
  orderId: string;
  channel: ChatChannel;
  senderId: string;
  messageType: ChatMessageKind;
  content: string;
  /** People already in the Socket.IO room — they see the message live, skip FCM. */
  excludeUserIds?: string[];
}

type PushRole = 'customer' | 'tailor' | 'courier';

interface Recipient {
  userId: string;
  role: PushRole;
  tokens: { token: string; locale: string }[];
}

/**
 * Who should be told about a new chat message: everyone allowed on the channel
 * except the sender (and anyone already watching the room).
 */
export function planChatRecipientIds(
  order: ChatOrderParticipants,
  channel: ChatChannel,
  senderId: string,
  excludeUserIds: string[] = []
): string[] {
  const ids = new Set<string>();
  switch (channel) {
    case 'TAILOR':
      ids.add(order.customerId);
      if (order.assignedTailorId) ids.add(order.assignedTailorId);
      break;
    case 'COURIER':
      ids.add(order.customerId);
      if (order.assignedCourierId) ids.add(order.assignedCourierId);
      if (order.assignedReturnCourierId) ids.add(order.assignedReturnCourierId);
      break;
    case 'TAILOR_COURIER':
      if (order.assignedTailorId) ids.add(order.assignedTailorId);
      if (order.assignedCourierId) ids.add(order.assignedCourierId);
      if (order.assignedReturnCourierId) ids.add(order.assignedReturnCourierId);
      break;
  }
  ids.delete(senderId);
  for (const id of excludeUserIds) ids.delete(id);
  return [...ids];
}

function chatEventForRole(role: PushRole): ChatPushEvent {
  return `${role}.chatMessage`;
}

export class ChatNotifier {
  constructor(
    private readonly _db: DbClient,
    private readonly _sender: PushSender
  ) {}

  /**
   * Announces a new chat message in the background. Never throws and never
   * delays the socket ack: a failed push must not fail a delivered message.
   */
  messageSent(command: ChatPushCommand): void {
    void this.dispatch(command).catch((error) =>
      console.error(`[push] Failed to notify chat for order ${command.orderId}`, error)
    );
  }

  /** Sends chat alerts; returns how many devices were targeted. */
  async dispatch(command: ChatPushCommand): Promise<number> {
    const order = await this._db.order.findUnique({
      where: { id: command.orderId },
      select: {
        reference: true,
        customerId: true,
        assignedTailorId: true,
        assignedCourierId: true,
        assignedReturnCourierId: true,
      },
    });
    if (!order) return 0;

    const recipientIds = planChatRecipientIds(
      order,
      command.channel,
      command.senderId,
      command.excludeUserIds
    );
    if (recipientIds.length === 0) return 0;

    const recipients = await this._recipientsById(recipientIds);
    if (recipients.length === 0) return 0;

    // One multicast per (event, language), so each role and locale get their copy.
    const buckets = new Map<string, { event: ChatPushEvent; locale: string; tokens: string[] }>();
    for (const { role, tokens } of recipients) {
      const event = chatEventForRole(role);
      for (const { token, locale } of tokens) {
        const key = `${event}:${locale}`;
        const bucket = buckets.get(key) ?? { event, locale, tokens: [] };
        bucket.tokens.push(token);
        buckets.set(key, bucket);
      }
    }

    let sent = 0;
    for (const { event, locale, tokens } of buckets.values()) {
      const { title, body } = chatPushText(event, locale, order.reference, command.messageType, command.content);
      const dead = await this._sender.send({
        tokens,
        title,
        body,
        data: {
          type: event,
          orderId: command.orderId,
          reference: order.reference,
          channel: command.channel,
        },
      });
      sent += tokens.length;
      if (dead.length > 0) {
        await this._db.deviceToken.deleteMany({ where: { token: { in: dead } } });
      }
    }
    if (sent > 0) {
      console.log(`[push] chat ${command.channel} for ${order.reference} sent to ${sent} device(s)`);
    }
    return sent;
  }

  private async _recipientsById(userIds: string[]): Promise<Recipient[]> {
    const users = await this._db.user.findMany({
      where: { id: { in: userIds }, role: { in: ['customer', 'tailor', 'courier'] } },
      select: { id: true, role: true, phone: true, deviceTokens: { select: { token: true, locale: true } } },
    });
    return users
      .filter((user) => !isDeletedAccountPhone(user.phone))
      .filter((user): user is typeof user & { role: PushRole } =>
        user.role === 'customer' || user.role === 'tailor' || user.role === 'courier'
      )
      .map((user) => ({ userId: user.id, role: user.role, tokens: user.deviceTokens }));
  }
}
