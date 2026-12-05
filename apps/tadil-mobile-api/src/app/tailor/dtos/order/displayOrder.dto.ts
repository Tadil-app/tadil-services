import { ApiProperty } from '@nestjs/swagger';
import { type OrderStatusType } from '@tadil-common';
import { InformationType } from '@tadil-informations';

export class Point {
  @ApiProperty()
  x!: number;
  @ApiProperty()
  y!: number;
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
  @ApiProperty()
  unit?: string;
  @ApiProperty()
  value!: string;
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
  @ApiProperty({ type: Point, isArray: true })
  customCoordinates!: Point[];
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
  @ApiProperty()
  coordinates!: Point[];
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

export class OrderStatusHistoryDTO {
  @ApiProperty()
  status!: OrderStatusType;
  @ApiProperty()
  timestamp!: Date;
}

export class DisplayOrderDTO {
  @ApiProperty()
  id!: string;
  @ApiProperty()
  customerId!: string;
  @ApiProperty()
  customerName!: string;
  @ApiProperty({ required: false, nullable: true })
  customerPhone?: string | null;
  /** Outbound courier (customer → tailor). */
  @ApiProperty({ required: false, nullable: true })
  courierName?: string | null;
  @ApiProperty({ required: false, nullable: true })
  courierPhone?: string | null;
  /** Return courier (tailor → customer). */
  @ApiProperty({ required: false, nullable: true })
  returnCourierName?: string | null;
  @ApiProperty({ required: false, nullable: true })
  returnCourierPhone?: string | null;
  @ApiProperty()
  reference!: string;
  @ApiProperty()
  date!: Date;
  @ApiProperty()
  totalPrice!: number;
  @ApiProperty({ description: "The logged-in tailor/driver's share of this order, in SAR" })
  myEarning!: number;
  @ApiProperty({ description: 'True once that share has been added to their wallet' })
  myEarningPaid!: boolean;
  @ApiProperty()
  status!: OrderStatusType;
  @ApiProperty({ type: DisplayOrderItemDTO, isArray: true })
  items!: DisplayOrderItemDTO[];
  @ApiProperty({ type: DisplayCustomOrderItemDTO, isArray: true })
  customItems!: DisplayCustomOrderItemDTO[];
  @ApiProperty({ type: OrderStatusHistoryDTO, isArray: true })
  history!: OrderStatusHistoryDTO[];
}
