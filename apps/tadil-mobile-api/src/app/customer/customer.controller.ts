import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
  Req,
  UseGuards,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiConsumes,
  ApiOkResponse,
  ApiParam,
  ApiQuery,
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { ORDER_STATUS, ReadableFile, transportationFee, type FileStorageService } from '@tadil-common';
import {
  CITY_NOT_SERVICEABLE_MESSAGE,
  DataReader,
  getPlatformSettings,
  isAddressInServiceableCity,
} from '@tadil-database';
import {
  DisplayAlterationDTO,
  DisplayModelDTO,
  DisplayModelImageDTO,
  InformationType,
  ModelCategory,
  CreateOrderDto,
  ConfirmPaymentDto,
  ConfirmPaymentResultDto,
  ReconcilePendingOrderResultDto,
  DisplayOrderDTO,
} from './dtos';
import { customerFileUploadOptions } from '../utils';
import { FileInterceptor } from '@nestjs/platform-express';
import { UploadFileDto } from './dtos/uploadFile.dto';
import { ConfirmReceiptUseCase } from '@tadil-customer';
import { CreateOrderUseCase, ConfirmPaymentUseCase, ReconcilePendingOrderUseCase, OrdersRepository } from '@tadil-orders';
import { AuthGuard } from '../auth/auth.guard';
import { isAppleReviewPhone } from './apple-review-phones';
import { isCheckoutPaymentBypassEnabled } from './checkout-payment-bypass';
import { OrderNotifier } from '@tadil-notifications';
import { fileIdFromLink, signedFileUrl } from '../common/files/file.link';
import { storeRetrySafeUpload } from '../common/files/stable-upload';
import { CacheService } from '../common/cache/cache.service';
import { CACHE_NS, CACHE_TTL } from '../common/cache/cache.keys';

@Controller('customer')
@ApiTags('Customer')
export class CustomerController {
  constructor(
    private readonly _dataReader: DataReader,
    @Inject('FileStorageService')
    private readonly _fileStorageService: FileStorageService,
    private readonly _confirmReceiptUseCase: ConfirmReceiptUseCase,
    private readonly _createOrderUseCase: CreateOrderUseCase,
    private readonly _confirmPaymentUseCase: ConfirmPaymentUseCase,
    private readonly _reconcilePendingOrderUseCase: ReconcilePendingOrderUseCase,
    @Inject('OrdersRepository')
    private readonly _ordersRepository: OrdersRepository,
    private readonly _orderNotifier: OrderNotifier,
    private readonly _cache: CacheService
  ) {}

  @Get('orders')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get all orders for the current customer' })
  @ApiOkResponse({ type: DisplayOrderDTO, isArray: true })
  async getOrders(@Req() req: any): Promise<DisplayOrderDTO[]> {
    const orders = await this._dataReader.queries.order.findMany({
      where: {
        customerId: req.user.sub,
        // PENDING is an unpaid checkout. It is not a placed order.
        status: { not: ORDER_STATUS.PENDING },
      },
      orderBy: { date: 'desc' },
      include: {
        customer: { select: { firstName: true, lastName: true } },
        assignedTailor: { select: { firstName: true, lastName: true, phone: true } },
        assignedCourier: { select: { firstName: true, lastName: true, phone: true } },
        assignedReturnCourier: { select: { firstName: true, lastName: true, phone: true } },
        items: { include: { sections: { include: { alterations: { include: { informations: true } } } } } },
        customItems: { include: { alterations: { include: { informations: true } } } },
        history: { orderBy: { timestamp: 'desc' } },
      },
    });

    return orders.map((order) => this._mapOrder(order));
  }

  @Post('orders')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new order from cart' })
  async createOrder(@Req() req: any, @Body() dto: CreateOrderDto) {
    const serviceable = await isAddressInServiceableCity(
      this._dataReader.queries,
      dto.addressId
    );
    if (!serviceable) {
      throw new BadRequestException(CITY_NOT_SERVICEABLE_MESSAGE);
    }

    const order = await this._createOrderUseCase.execute({
      customerId: req.user.sub,
      addressId: dto.addressId,
      checkoutKey: dto.checkoutKey,
      ...withPlainFileIds(dto),
      settings: await getPlatformSettings(this._dataReader.queries),
    });

    const skipPayment =
      isAppleReviewPhone(req.user?.phone) || isCheckoutPaymentBypassEnabled();
    if (!skipPayment) {
      return order;
    }

    if (order.status === ORDER_STATUS.PENDING) {
      await this._ordersRepository.transitionStatus(
        order.id,
        ORDER_STATUS.PENDING,
        ORDER_STATUS.WAITING_FOR_TAILOR_ASSIGNMENT
      );
    }

    return {
      ...order,
      status: ORDER_STATUS.WAITING_FOR_TAILOR_ASSIGNMENT,
      cashOnDelivery: true,
    };
  }

  // Public: guests see the fee in the cart, and it only reads platform settings.
  @Get('delivery-fee')
  @ApiOperation({ summary: 'Transportation fee for a cart whose items cost `itemsTotal` SAR' })
  @ApiQuery({ name: 'itemsTotal', type: Number })
  async getDeliveryFee(@Query('itemsTotal') itemsTotal: string) {
    const total = Number(itemsTotal);
    if (!Number.isFinite(total) || total < 0) {
      throw new BadRequestException('itemsTotal must be a non-negative number');
    }
    const settings = await this._cache.wrapVersioned(
      CACHE_NS.settings,
      'platform',
      CACHE_TTL.settings,
      () => getPlatformSettings(this._dataReader.queries)
    );
    return {
      deliveryFee: transportationFee(total, settings),
      freeDeliveryThreshold: settings.freeDeliveryThreshold,
    };
  }

  @Post('orders/:orderId/reconcile')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Settle a pending order: confirm it if Moyasar holds a paid payment, otherwise drop it',
  })
  @ApiOkResponse({ type: ReconcilePendingOrderResultDto })
  async reconcilePendingOrder(
    @Req() req: any,
    @Param('orderId') orderId: string
  ): Promise<ReconcilePendingOrderResultDto> {
    const status = await this._reconcilePendingOrderUseCase.execute({
      orderId,
      customerId: req.user.sub,
    });
    if (status === 'confirmed') {
      // The order is now open to tailors. Repeats are dropped by the notifier.
      this._orderNotifier.orderStatusChanged(orderId);
    }
    return { status };
  }

  @Post('payments/confirm')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Confirm a Moyasar payment and place its order' })
  @ApiOkResponse({ type: ConfirmPaymentResultDto })
  async confirmPayment(
    @Req() req: any,
    @Body() dto: ConfirmPaymentDto
  ): Promise<ConfirmPaymentResultDto> {
    const result = await this._confirmPaymentUseCase.execute({
      paymentId: dto.paymentId,
      orderId: dto.orderId,
      customerId: req.user.sub,
    });
    // The order is now open to tailors. Repeats are dropped by the notifier.
    this._orderNotifier.orderStatusChanged(result.orderId);
    return result;
  }

  @Post('orders/:orderId/confirm-receipt')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Confirm receipt of items from return courier' })
  async confirmReceipt(@Req() req: any, @Param('orderId') orderId: string) {
    const confirmed = await this._confirmReceiptUseCase.execute({
      customerId: req.user.sub,
      orderId,
      settings: await getPlatformSettings(this._dataReader.queries),
    });
    if (!confirmed) {
      throw new ForbiddenException(
        'Order is not yours or is not out for delivery to you'
      );
    }
  }

  @Get('models')
  @ApiOkResponse({ type: DisplayModelDTO, isArray: true })
  @ApiQuery({
    name: 'category',
    required: false,
    enum: ModelCategory,
  })
  async getModels(
    @Query('category') category?: ModelCategory
  ): Promise<DisplayModelDTO[]> {
    // Invalid values (e.g. the literal "undefined" from a bad client route)
    // must not hit Prisma's enum filter — that throws and becomes a 500.
    const validCategories = new Set(Object.values(ModelCategory));
    const categoryFilter =
      category && validCategories.has(category) ? category : undefined;
    return this._cache.wrapVersioned(
      CACHE_NS.catalog,
      `models:${categoryFilter ?? 'all'}`,
      CACHE_TTL.catalog,
      async () => {
        const data = await this._dataReader.queries.model.findMany({
          where:
            {
              OR: categoryFilter
                ? [
                    { category: categoryFilter },
                    { category: ModelCategory.ALL },
                  ]
                : undefined,
            },
          include: { images: { select: { fileId: true } } },
        });
        return data.map((model) => {
          const thumbnailImage =
            model.images.length > 0 ? model.images[0] : undefined;
          return {
            id: model.id,
            englishName: model.englishName,
            arabicName: model.arabicName,
            hindiName: model.hindiName,
            urduName: model.urduName,
            bengaliName: model.bengaliName,
            category: model.category as ModelCategory,
            thumbnailImageUrl: thumbnailImage
              ? `${process.env.TADIL_MOBILE_API}/api/files/${thumbnailImage.fileId}`
              : undefined,
          };
        });
      }
    );
  }

  @Get('models/:id/images')
  @ApiParam({ name: 'id', type: 'string' })
  @ApiOkResponse({ type: DisplayModelImageDTO, isArray: true })
  async getModelImages(
    @Param('id') id: string
  ): Promise<DisplayModelImageDTO[]> {
    return this._cache.wrapVersioned(
      CACHE_NS.catalog,
      `images:${id}`,
      CACHE_TTL.catalog,
      async () => {
        const modelImages = await this._dataReader.queries.modelImage.findMany({
          where: { modelId: id },
          include: { sections: { orderBy: { sorting: 'asc' } } },
        });

        return modelImages.map((image) => {
          return {
            id: image.id,
            imageUrl: `${process.env.TADIL_MOBILE_API}/api/files/${image.fileId}`,
            sections: image.sections.map((section) => ({
              id: section.id,
              englishName: section.englishName,
              arabicName: section.arabicName,
              hindiName: section.hindiName,
              urduName: section.urduName,
              bengaliName: section.bengaliName,
              coordinates: section.coordinates,
            })),
          };
        });
      }
    );
  }

  @Get('alterations')
  @ApiOkResponse({ type: DisplayAlterationDTO, isArray: true })
  @ApiQuery({
    name: 'sectionId',
    type: 'string',
    required: false,
  })
  async getAlterations(
    @Query('sectionId') sectionId?: string
  ): Promise<DisplayAlterationDTO[]> {
    return this._cache.wrapVersioned(
      CACHE_NS.catalog,
      `alterations:${sectionId ?? 'all'}`,
      CACHE_TTL.catalog,
      async () => {
        const alterations = await this._dataReader.queries.alteration.findMany({
          where: sectionId
            ? {
                sections: {
                  some: {
                    id: sectionId,
                  },
                },
              }
            : undefined,
          include: {
            informations: {
              include: { extras: { orderBy: { sorting: 'asc' } } },
              orderBy: { sorting: 'asc' },
            },
          },
          orderBy: { sorting: 'asc' },
        });

        return alterations.map((alteration) => ({
          id: alteration.id,
          englishName: alteration.englishName,
          arabicName: alteration.arabicName,
          hindiName: alteration.hindiName,
          urduName: alteration.urduName,
          bengaliName: alteration.bengaliName,
          price: alteration.price,
          informations: alteration.informations.map((info) => ({
            id: info.id,
            englishName: info.englishName,
            arabicName: info.arabicName,
            hindiName: info.hindiName,
            urduName: info.urduName,
            bengaliName: info.bengaliName,
            isRequired: info.isRequired,
            type: info.type as InformationType,
            extras: info.extras,
            unit: info.unit ?? undefined,
          })),
        }));
      }
    );
  }

  @Post('files/upload')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', customerFileUploadOptions))
  async uploadFile(
    @Req() req: { user?: { sub?: string } },
    @UploadedFile() file: Express.Multer.File,
    @Body() _body: UploadFileDto
  ): Promise<string> {
    const imageFile: ReadableFile = {
      path: file.path,
      mimetype: file.mimetype,
      originalName: file.originalname,
      size: file.size,
    };

    const imageFileId = await storeRetrySafeUpload(
      this._fileStorageService,
      req.user?.sub ?? 'anonymous',
      imageFile
    );

    // Signed, so the uploader can show the photo/audio. The app sends it back;
    // createOrder keeps only the file id.
    return signedFileUrl(imageFileId);
  }

  private _mapOrder(order: any): DisplayOrderDTO {
    const {
      assignedTailor,
      assignedCourier,
      assignedReturnCourier,
      customer,
      ...rest
    } = order;

    return {
      ...rest,
      customerName: `${customer.firstName} ${customer.lastName}`,
      tailorName: assignedTailor
        ? `${assignedTailor.firstName} ${assignedTailor.lastName}`.trim()
        : null,
      tailorPhone: assignedTailor?.phone ?? null,
      courierName: assignedCourier
        ? `${assignedCourier.firstName} ${assignedCourier.lastName}`.trim()
        : null,
      courierPhone: assignedCourier?.phone ?? null,
      returnCourierName: assignedReturnCourier
        ? `${assignedReturnCourier.firstName} ${assignedReturnCourier.lastName}`.trim()
        : null,
      returnCourierPhone: assignedReturnCourier?.phone ?? null,
      items: order.items.map((item: any) => ({
        ...item,
        imageFileUrl: signedFileUrl(item.imageFileId),
        sections: item.sections.map((section: any) => ({
          ...section,
          alterations: section.alterations.map((alt: any) =>
            mapAlteration(alt)
          ),
        })),
      })),
      customItems: order.customItems.map((item: any) => ({
        ...item,
        imageFileUrl: signedFileUrl(item.imageFileId),
        alterations: item.alterations.map((alt: any) => mapAlteration(alt)),
      })),
      history: order.history || [],
    };
  }
}

function mapAlteration(alt: any) {
  const { customerVoiceMessageFileId, ...rest } = alt;
  return {
    ...rest,
    customerNote: alt.customerNote ?? null,
    customerVoiceMessageUrl: customerVoiceMessageFileId
      ? signedFileUrl(customerVoiceMessageFileId)
      : null,
    informations: alt.informations.map((info: any) => ({
      ...info,
      type: info.type as InformationType,
      unit: info.unit ?? undefined,
      extraDetails: info.extraDetails,
    })),
  };
}

function plainAlterationVoiceId(alt: any) {
  const voiceId = fileIdFromLink(alt?.customerVoiceMessageFileId);
  return {
    ...alt,
    customerVoiceMessageFileId:
      typeof voiceId === 'string' && voiceId.length > 0 ? voiceId : undefined,
    customerNote:
      typeof alt?.customerNote === 'string' && alt.customerNote.trim()
        ? alt.customerNote.trim()
        : undefined,
  };
}

/** The order's items with their image links reduced to stored file ids. */
function withPlainFileIds(
  dto: CreateOrderDto
): Pick<CreateOrderDto, 'items' | 'customItems'> {
  return {
    items: dto.items?.map((item) => ({
      ...item,
      imageFileId: fileIdFromLink(item?.imageFileId),
      sections: Array.isArray(item?.sections)
        ? item.sections.map((section: any) => ({
            ...section,
            imageFileId: fileIdFromLink(section?.imageFileId),
            alterations: Array.isArray(section?.alterations)
              ? section.alterations.map(plainAlterationVoiceId)
              : section?.alterations,
          }))
        : item?.sections,
    })),
    customItems: dto.customItems?.map((item) => ({
      ...item,
      imageFileId: fileIdFromLink(item?.imageFileId),
      alterations: Array.isArray(item?.alterations)
        ? item.alterations.map(plainAlterationVoiceId)
        : item?.alterations,
    })),
  };
}
