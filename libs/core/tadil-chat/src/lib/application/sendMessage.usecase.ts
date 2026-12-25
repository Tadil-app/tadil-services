import { MessageChannel } from '@prisma/client';
import { ChatMessage, ChatRepository } from '../chat.repository';
import { v4 as uuid, validate as isUuid } from 'uuid';

export interface SendMessageCommand {
  orderId: string;
  senderId: string;
  channel: MessageChannel;
  type: 'TEXT' | 'IMAGE' | 'AUDIO';
  content: string;
  metadata?: any;
  /** Client-generated id. The same id on retry returns the stored message. */
  clientMessageId?: string;
}

export interface SendMessageResult {
  message: ChatMessage;
  created: boolean;
}

export class SendMessageUseCase {
  constructor(private readonly _chatRepository: ChatRepository) {}

  async execute(command: SendMessageCommand): Promise<SendMessageResult> {
    const message: ChatMessage = {
      id: command.clientMessageId && isUuid(command.clientMessageId)
        ? command.clientMessageId
        : uuid(),
      senderId: command.senderId,
      type: command.type,
      content: command.content,
      timestamp: new Date().toISOString(),
      metadata: command.metadata,
    };

    return this._chatRepository.addMessage(command.orderId, command.channel, message);
  }
}
