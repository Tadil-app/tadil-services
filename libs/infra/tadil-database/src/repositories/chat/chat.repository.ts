import { Chat, ChatMessage, ChatRepository } from '@tadil-chat';
import { MessageChannel, Prisma } from '@prisma/client';
import { DbClient } from '../../dbClient';

export class PrismaChatRepository implements ChatRepository {
  constructor(private readonly _db: DbClient) {}

  async getChat(orderId: string, channel: MessageChannel): Promise<Chat | undefined> {
    console.log(`[PrismaChatRepository] getChat: ${orderId}, ${channel}`);
    const chat = await this._db.chat.findUnique({
      where: {
        orderId_channel: {
          orderId,
          channel,
        },
      },
    });

    if (!chat) return undefined;

    return {
      id: chat.id,
      orderId: chat.orderId,
      channel: chat.channel,
      messages: chat.content as unknown as ChatMessage[],
      updatedAt: chat.updatedAt.toISOString(),
    };
  }

  async addMessage(
    orderId: string,
    channel: MessageChannel,
    message: ChatMessage
  ): Promise<{ created: boolean; message: ChatMessage }> {
    console.log(`[PrismaChatRepository] addMessage: ${orderId}, ${channel}`);
    return this._db.$transaction(async (db) => {
      // Serialize JSON read-modify-write for this chat so two sends cannot
      // drop each other, and a retry with the same id stays a no-op.
      await db.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`${orderId}:${channel}`}))`;

      const existingChat = await db.chat.findUnique({
        where: {
          orderId_channel: {
            orderId,
            channel,
          },
        },
      });

      if (!existingChat) {
        await db.chat.create({
          data: {
            orderId,
            channel,
            content: [message] as unknown as Prisma.JsonArray,
          },
        });
        return { created: true, message };
      }

      const messages = Array.isArray(existingChat.content)
        ? (existingChat.content as unknown as ChatMessage[])
        : [];
      const duplicate = messages.find((stored) => stored.id === message.id);
      if (duplicate) {
        return { created: false, message: duplicate };
      }

      await db.chat.update({
        where: { id: existingChat.id },
        data: {
          content: [...messages, message] as unknown as Prisma.JsonArray,
        },
      });
      return { created: true, message };
    });
  }

  async deleteMessage(
    orderId: string,
    channel: MessageChannel,
    messageId: string,
    senderId: string
  ): Promise<void> {
    const existingChat = await this._db.chat.findUnique({
      where: {
        orderId_channel: {
          orderId,
          channel,
        },
      },
    });

    if (!existingChat) return;

    const messages = Array.isArray(existingChat.content) ? (existingChat.content as ChatMessage[]) : [];
    const updatedMessages = messages.map((msg) => {
      if (msg.id === messageId && msg.senderId === senderId) {
        return {
          ...msg,
          deletedAt: new Date().toISOString(),
        };
      }
      return msg;
    });

    await this._db.chat.update({
      where: { id: existingChat.id },
      data: {
        content: updatedMessages as unknown as Prisma.JsonArray,
      },
    });
  }

  async editMessage(
    orderId: string,
    channel: MessageChannel,
    messageId: string,
    senderId: string,
    newContent: string
  ): Promise<void> {
    const existingChat = await this._db.chat.findUnique({
      where: {
        orderId_channel: {
          orderId,
          channel,
        },
      },
    });

    if (!existingChat) return;

    const messages = Array.isArray(existingChat.content) ? (existingChat.content as ChatMessage[]) : [];
    const updatedMessages = messages.map((msg) => {
      if (msg.id === messageId && msg.senderId === senderId && msg.type === 'TEXT') {
        return {
          ...msg,
          content: newContent,
          isEdited: true,
        };
      }
      return msg;
    });

    await this._db.chat.update({
      where: { id: existingChat.id },
      data: {
        content: updatedMessages as unknown as Prisma.JsonArray,
      },
    });
  }
}
