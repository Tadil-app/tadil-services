import { ApiProperty } from '@nestjs/swagger';

export class OrderRequestRecipientDto {
  @ApiProperty()
  userId!: string;

  @ApiProperty()
  firstName!: string;

  @ApiProperty()
  lastName!: string;

  @ApiProperty()
  phone!: string;

  @ApiProperty()
  deviceCount!: number;

  @ApiProperty()
  pushSent!: boolean;

  @ApiProperty({ required: false, nullable: true })
  sentAt!: string | null;

  @ApiProperty({ enum: ['accepted', 'refused', 'no_reaction'] })
  reaction!: string;
}

export class OrderRequestWaveDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  event!: string;

  @ApiProperty()
  role!: string;

  @ApiProperty()
  sentAt!: string;

  @ApiProperty()
  recipientsRecorded!: boolean;

  @ApiProperty()
  acceptedCount!: number;

  @ApiProperty()
  refusedCount!: number;

  @ApiProperty()
  noReactionCount!: number;

  @ApiProperty({ type: OrderRequestRecipientDto, isArray: true })
  recipients!: OrderRequestRecipientDto[];
}

export class OrderRequestNotificationDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  reference!: string;

  @ApiProperty()
  date!: string;

  @ApiProperty()
  status!: string;

  @ApiProperty()
  customerName!: string;

  @ApiProperty({ required: false })
  cityNameAr?: string;

  @ApiProperty({ required: false })
  cityNameEn?: string;

  @ApiProperty({ required: false })
  cityNameBn?: string;

  @ApiProperty({ required: false })
  cityNameHi?: string;

  @ApiProperty({ required: false })
  cityNameUr?: string;

  @ApiProperty({ required: false })
  districtNameAr?: string;

  @ApiProperty({ required: false })
  districtNameEn?: string;

  @ApiProperty({ required: false })
  districtNameBn?: string;

  @ApiProperty({ required: false })
  districtNameHi?: string;

  @ApiProperty({ required: false })
  districtNameUr?: string;

  @ApiProperty()
  acceptedCount!: number;

  @ApiProperty()
  refusedCount!: number;

  @ApiProperty()
  noReactionCount!: number;

  @ApiProperty({ type: OrderRequestWaveDto, isArray: true })
  waves!: OrderRequestWaveDto[];
}

export class PaginatedOrderRequestNotificationsDto {
  @ApiProperty({ type: OrderRequestNotificationDto, isArray: true })
  data!: OrderRequestNotificationDto[];

  @ApiProperty()
  total!: number;

  @ApiProperty()
  page!: number;

  @ApiProperty()
  pageSize!: number;
}
