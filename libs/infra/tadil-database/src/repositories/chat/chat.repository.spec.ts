import { MessageChannel } from '@prisma/client';
import { ChatMessage } from '@tadil-chat';

jest.mock('uuid', () => ({ v4: () => 'generated-id' }));
import { PrismaChatRepository } from './chat.repository';

function createMemoryChatDb() {
  let chat: { id: string; orderId: string; channel: MessageChannel; content: ChatMessage[] } | null =
    null;

  const db = {
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn(db)),
    chat: {
      findUnique: jest.fn(async () => chat),
      create: jest.fn(async ({ data }: { data: { orderId: string; channel: MessageChannel; content: ChatMessage[] } }) => {
        chat = {
          id: 'chat-1',
          orderId: data.orderId,
          channel: data.channel,
          content: data.content,
        };
        return chat;
      }),
      update: jest.fn(async ({ data }: { data: { content: ChatMessage[] } }) => {
        if (!chat) throw new Error('Chat not found');
        chat = { ...chat, content: data.content };
        return chat;
      }),
    },
  };

  return {
    db,
    messages: () => chat?.content ?? [],
  };
}

describe('PrismaChatRepository retries', () => {
  const message: ChatMessage = {
    id: '11111111-1111-4111-8111-111111111111',
    senderId: 'user-1',
    type: 'TEXT',
    content: 'hello',
    timestamp: '2026-12-25T12:00:00.000Z',
  };

  it('stores the first message and ignores a retry with the same id', async () => {
    const memory = createMemoryChatDb();
    const repository = new PrismaChatRepository(memory.db as never);

    const first = await repository.addMessage('order-1', MessageChannel.TAILOR, message);
    const retry = await repository.addMessage('order-1', MessageChannel.TAILOR, {
      ...message,
      content: 'hello again',
    });

    expect(first).toEqual({ created: true, message });
    expect(retry.created).toBe(false);
    expect(retry.message).toEqual(message);
    expect(memory.messages()).toHaveLength(1);
    expect(memory.db.chat.update).not.toHaveBeenCalled();
  });

  it('appends a different message id', async () => {
    const memory = createMemoryChatDb();
    const repository = new PrismaChatRepository(memory.db as never);
    const second: ChatMessage = { ...message, id: '22222222-2222-4222-8222-222222222222', content: 'second' };

    await repository.addMessage('order-1', MessageChannel.TAILOR, message);
    const created = await repository.addMessage('order-1', MessageChannel.TAILOR, second);

    expect(created.created).toBe(true);
    expect(memory.messages().map((item) => item.id)).toEqual([message.id, second.id]);
  });
});
