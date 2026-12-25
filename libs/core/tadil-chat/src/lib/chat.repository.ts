import { MessageChannel } from '@prisma/client';

export interface ChatMessage {
  id: string;
  senderId: string;
  type: 'TEXT' | 'IMAGE' | 'AUDIO';
  content: string; // The message text, or the file URL
  timestamp: string;
  metadata?: any; // e.g., audio duration, image dimensions
  deletedAt?: string;
  isEdited?: boolean;
}

export interface Chat {
  id: string;
  orderId: string;
  channel: MessageChannel;
  messages: ChatMessage[];
  updatedAt: string;
}

export interface ChatRepository {
  getChat(orderId: string, channel: MessageChannel): Promise<Chat | undefined>;
  /**
   * Appends `message` unless a message with the same id is already stored.
   * `created` is false on a retry so callers can skip a second broadcast.
   */
  addMessage(
    orderId: string,
    channel: MessageChannel,
    message: ChatMessage
  ): Promise<{ created: boolean; message: ChatMessage }>;
  deleteMessage(orderId: string, channel: MessageChannel, messageId: string, senderId: string): Promise<void>;
  editMessage(orderId: string, channel: MessageChannel, messageId: string, senderId: string, newContent: string): Promise<void>;
}
