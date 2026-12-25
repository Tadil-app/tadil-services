import { MessageChannel } from '@prisma/client';
import { Chat, ChatMessage, ChatRepository } from '../chat.repository';
import { SendMessageUseCase } from './sendMessage.usecase';

jest.mock('uuid', () => ({
  v4: () => 'generated-id',
  validate: (id: string) =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      id
    ),
}));

class MemoryChatRepository implements ChatRepository {
  chats = new Map<string, ChatMessage[]>();

  async getChat(): Promise<Chat | undefined> {
    return undefined;
  }

  async addMessage(
    orderId: string,
    channel: MessageChannel,
    message: ChatMessage
  ): Promise<{ created: boolean; message: ChatMessage }> {
    const key = `${orderId}:${channel}`;
    const messages = this.chats.get(key) ?? [];
    const duplicate = messages.find((stored) => stored.id === message.id);
    if (duplicate) return { created: false, message: duplicate };
    messages.push(message);
    this.chats.set(key, messages);
    return { created: true, message };
  }

  async deleteMessage(): Promise<void> {}
  async editMessage(): Promise<void> {}
}

describe('SendMessageUseCase', () => {
  const clientMessageId = '11111111-1111-4111-8111-111111111111';
  let repository: MemoryChatRepository;
  let useCase: SendMessageUseCase;

  beforeEach(() => {
    repository = new MemoryChatRepository();
    useCase = new SendMessageUseCase(repository);
  });

  it('stores a new message under the client id', async () => {
    const result = await useCase.execute({
      orderId: 'order-1',
      senderId: 'user-1',
      channel: 'TAILOR',
      type: 'TEXT',
      content: 'hello',
      clientMessageId,
    });

    expect(result.created).toBe(true);
    expect(result.message.id).toBe(clientMessageId);
    expect(repository.chats.get('order-1:TAILOR')).toHaveLength(1);
  });

  it('returns the stored message when the same client id is retried', async () => {
    const command = {
      orderId: 'order-1',
      senderId: 'user-1',
      channel: 'TAILOR' as const,
      type: 'TEXT' as const,
      content: 'hello',
      clientMessageId,
    };

    const first = await useCase.execute(command);
    const retry = await useCase.execute(command);

    expect(retry.created).toBe(false);
    expect(retry.message.id).toBe(first.message.id);
    expect(retry.message.timestamp).toBe(first.message.timestamp);
    expect(repository.chats.get('order-1:TAILOR')).toHaveLength(1);
  });

  it('generates an id when the client does not send one', async () => {
    const result = await useCase.execute({
      orderId: 'order-1',
      senderId: 'user-1',
      channel: 'TAILOR',
      type: 'TEXT',
      content: 'hello',
    });

    expect(result.message.id).toBe('generated-id');
  });
});
