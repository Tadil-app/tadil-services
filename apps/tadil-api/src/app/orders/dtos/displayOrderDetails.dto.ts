import { ApiProperty } from '@nestjs/swagger';
import { InformationType } from '@prisma/client';
import { DisplayOrderDto } from './displayOrder.dto';

export class OrderPointDto {
  @ApiProperty()
  x!: number;
  @ApiProperty()
  y!: number;
}

export class DisplayExtraSnapshotDTO {
  @ApiProperty()
  id!: string;
  @ApiProperty()
  englishName!: string;
  @ApiProperty()
  arabicName!: string;
  @ApiProperty()
  urduName!: string;
  @ApiProperty()
  hindiName!: string;
  @ApiProperty()
  bengaliName!: string;
  @ApiProperty()
  price!: number;
}

export class DisplayItemInformationDTO {
  @ApiProperty()
  id!: string;
  @ApiProperty()
  englishName!: string;
  @ApiProperty()
  arabicName!: string;
  @ApiProperty()
  urduName!: string;
  @ApiProperty()
  hindiName!: string;
  @ApiProperty()
  bengaliName!: string;
  @ApiProperty()
  type!: InformationType;
  @ApiProperty({ required: false })
  unit?: string;
  @ApiProperty()
  value!: string;
  @ApiProperty({ type: DisplayExtraSnapshotDTO, required: false })
  extraDetails?: DisplayExtraSnapshotDTO;
}

export class DisplayItemAlterationDTO {
  @ApiProperty()
  id!: string;
  @ApiProperty()
  englishName!: string;
  @ApiProperty()
  arabicName!: string;
  @ApiProperty()
  urduName!: string;
  @ApiProperty()
  hindiName!: string;
  @ApiProperty()
  bengaliName!: string;
  @ApiProperty()
  price!: number;
  @ApiProperty({ type: OrderPointDto, isArray: true })
  customCoordinates!: OrderPointDto[];
  @ApiProperty({ type: DisplayItemInformationDTO, isArray: true })
  informations!: DisplayItemInformationDTO[];
  @ApiProperty({ required: false, nullable: true })
  customerNote?: string | null;
  @ApiProperty({ required: false, nullable: true })
  customerVoiceMessageUrl?: string | null;
}

export class DisplayOrderItemSectionDTO {
  @ApiProperty()
  id!: string;
  @ApiProperty()
  englishName!: string;
  @ApiProperty()
  arabicName!: string;
  @ApiProperty()
  urduName!: string;
  @ApiProperty()
  hindiName!: string;
  @ApiProperty()
  bengaliName!: string;
  @ApiProperty({ type: OrderPointDto, isArray: true })
  coordinates!: OrderPointDto[];
  @ApiProperty({ type: DisplayItemAlterationDTO, isArray: true })
  alterations!: DisplayItemAlterationDTO[];
}

export class DisplayOrderItemDTO {
  @ApiProperty()
  id!: string;
  @ApiProperty()
  englishName!: string;
  @ApiProperty()
  arabicName!: string;
  @ApiProperty()
  urduName!: string;
  @ApiProperty()
  hindiName!: string;
  @ApiProperty()
  bengaliName!: string;
  @ApiProperty()
  imageFileUrl!: string;
  @ApiProperty()
  price!: number;
  @ApiProperty({ type: DisplayOrderItemSectionDTO, isArray: true })
  sections!: DisplayOrderItemSectionDTO[];
}

export class DisplayCustomOrderItemDTO {
  @ApiProperty()
  id!: string;
  @ApiProperty()
  price!: number;
  @ApiProperty()
  imageFileUrl!: string;
  @ApiProperty({ type: DisplayItemAlterationDTO, isArray: true })
  alterations!: DisplayItemAlterationDTO[];
}

export class ChatMessageDto {
  @ApiProperty()
  id!: string;
  @ApiProperty()
  senderId!: string;
  @ApiProperty()
  type!: string;
  @ApiProperty()
  content!: string;
  @ApiProperty()
  timestamp!: string;
  @ApiProperty({ required: false })
  metadata?: any;
  @ApiProperty({ required: false })
  deletedAt?: string;
  @ApiProperty({ required: false })
  isEdited?: boolean;
}

export class ChatDto {
  @ApiProperty()
  id!: string;
  @ApiProperty()
  channel!: string;
  @ApiProperty({ type: ChatMessageDto, isArray: true })
  messages!: ChatMessageDto[];
  @ApiProperty()
  updatedAt!: string;
}

/** How the order's money is split among intervenants (current platform rates). */
export class OrderMoneyDistributionDto {
  @ApiProperty({ description: 'Alteration items total (excludes delivery fee)' })
  itemsTotal!: number;

  @ApiProperty({ description: 'Customer pickup & delivery fee stored on the order' })
  customerDeliveryFee!: number;

  @ApiProperty({ description: 'What the customer pays (items + fee)' })
  customerTotal!: number;

  @ApiProperty({ description: 'Tailor payout from the items total' })
  tailor!: number;

  @ApiProperty({ description: "Tadil's share of the items (incl. rounding residual)" })
  tadil!: number;

  @ApiProperty({ description: 'Amount of the items reserved to fund delivery' })
  deliveryFunding!: number;

  @ApiProperty({ description: 'Courier payout for the pickup trip' })
  courierPickup!: number;

  @ApiProperty({ description: 'Courier payout for the return trip' })
  courierReturn!: number;

  @ApiProperty({ description: 'Both courier trips together' })
  courierPay!: number;

  @ApiProperty({
    description: 'Excess delivery funding after covering courier pay (Tadil support balance)',
  })
  deliverySurplus!: number;
}

export class DisplayOrderDetailsDto extends DisplayOrderDto {
  @ApiProperty({ description: 'Pickup & delivery fee charged to the customer' })
  deliveryFee!: number;

  @ApiProperty({ type: OrderMoneyDistributionDto })
  moneyDistribution!: OrderMoneyDistributionDto;

  @ApiProperty({ type: DisplayOrderItemDTO, isArray: true })
  items!: DisplayOrderItemDTO[];

  @ApiProperty({ type: DisplayCustomOrderItemDTO, isArray: true })
  customItems!: DisplayCustomOrderItemDTO[];

  @ApiProperty({ type: ChatDto, isArray: true })
  chats!: ChatDto[];
}
