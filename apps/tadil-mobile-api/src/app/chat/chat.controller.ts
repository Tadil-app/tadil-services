import {
  Controller,
  Get,
  Inject,
  Param,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  Logger,
  Req,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { DbClient } from '@tadil-database';
import { canAccessChat, findOrderParticipants, isChatChannel } from './chat-access';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AuthGuard } from '../auth/auth.guard';
import { MessageChannel } from '@prisma/client';
import { FileInterceptor } from '@nestjs/platform-express';
import { chatFileUploadOptions } from '../utils';
import { ReadableFile, type FileStorageService } from '@tadil-common';
import { type ChatRepository } from '@tadil-chat';
import { signedFileUrl } from '../common/files/file.link';
import { storeRetrySafeUpload } from '../common/files/stable-upload';

@Controller('chat')
@ApiTags('Chat')
@UseGuards(AuthGuard)
@ApiBearerAuth()
export class ChatController {
  private readonly logger = new Logger(ChatController.name);

  constructor(
    @Inject('ChatRepository')
    private readonly _chatRepository: ChatRepository,
    @Inject('FileStorageService')
    private readonly _fileStorageService: FileStorageService,
    private readonly _db: DbClient
  ) {}

  @Get('/:orderId/:channel')
  @ApiOperation({ summary: 'Get chat history' })
  async getMessages(
    @Param('orderId') orderId: string,
    @Param('channel') channel: MessageChannel,
    @Req() request: { user?: { sub?: string } }
  ) {
    if (!isChatChannel(channel)) {
      throw new BadRequestException('Unknown chat channel');
    }
    const order = await findOrderParticipants(this._db, orderId);
    if (!order || !canAccessChat(order, channel, request.user?.sub ?? '')) {
      throw new ForbiddenException();
    }

    this.logger.log(`Fetching chat history for order ${orderId} and channel ${channel}`);
    const chat = await this._chatRepository.getChat(orderId, channel);

    if (!chat) {
      this.logger.log(`No chat found for order ${orderId} and channel ${channel}`);
      return [];
    }

    this.logger.log(`Found ${chat.messages.length} messages for order ${orderId}`);

    return chat.messages.map((msg) => ({
      ...msg,
      content: msg.type !== 'TEXT' 
        ? signedFileUrl(msg.content)
        : msg.content,
    }));
  }


  @Post('upload')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload a file for chat (Image or Audio)' })
  @UseInterceptors(FileInterceptor('file', chatFileUploadOptions))
  async uploadFile(
    @Req() request: { user?: { sub?: string } },
    @UploadedFile() file: Express.Multer.File
  ): Promise<string> {
    const imageFile: ReadableFile = {
      path: file.path,
      mimetype: file.mimetype,
      originalName: file.originalname,
      size: file.size,
    };

    // We return just the fileId, the client will then send it via WebSocket as 'content'
    return storeRetrySafeUpload(
      this._fileStorageService,
      request.user?.sub ?? 'anonymous',
      imageFile
    );
  }
}
