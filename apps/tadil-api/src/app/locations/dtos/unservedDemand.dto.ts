import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UnservedDemandRequestDTO {
  @ApiProperty()
  id!: string;
  @ApiProperty({ enum: ['order', 'waitlist'] })
  kind!: 'order' | 'waitlist';
  @ApiPropertyOptional()
  reference?: string;
  @ApiProperty()
  createdAt!: string;
  @ApiPropertyOptional()
  status?: string;
  @ApiPropertyOptional()
  totalPrice?: number;
  @ApiPropertyOptional({ nullable: true, type: String })
  customerName?: string | null;
  @ApiPropertyOptional({ nullable: true, type: String })
  phone?: string | null;
  @ApiPropertyOptional({ nullable: true, type: Number })
  cityId?: number | null;
  @ApiPropertyOptional({ nullable: true, type: String })
  districtId?: string | null;
  @ApiPropertyOptional()
  cityNameEn?: string;
  @ApiPropertyOptional()
  cityNameAr?: string;
  @ApiPropertyOptional()
  districtNameEn?: string | null;
  @ApiPropertyOptional()
  districtNameAr?: string | null;
}

export class UnservedCityDemandDTO {
  @ApiProperty()
  id!: number;
  @ApiProperty()
  arabicName!: string;
  @ApiProperty()
  englishName!: string;
  @ApiProperty()
  bengaliName!: string;
  @ApiProperty()
  hindiName!: string;
  @ApiProperty()
  urduName!: string;
  @ApiProperty()
  requestCount!: number;
  @ApiProperty({ type: UnservedDemandRequestDTO, isArray: true })
  requests!: UnservedDemandRequestDTO[];
}

export class UnservedDistrictDemandDTO {
  @ApiProperty()
  id!: string;
  @ApiProperty()
  cityId!: number;
  @ApiProperty()
  arabicName!: string;
  @ApiProperty()
  englishName!: string;
  @ApiProperty()
  bengaliName!: string;
  @ApiProperty()
  hindiName!: string;
  @ApiProperty()
  urduName!: string;
  @ApiProperty()
  cityArabicName!: string;
  @ApiProperty()
  cityEnglishName!: string;
  @ApiProperty()
  cityBengaliName!: string;
  @ApiProperty()
  cityHindiName!: string;
  @ApiProperty()
  cityUrduName!: string;
  @ApiProperty()
  requestCount!: number;
  @ApiProperty({ type: UnservedDemandRequestDTO, isArray: true })
  requests!: UnservedDemandRequestDTO[];
}

export class UnservedDemandDTO {
  @ApiProperty({ type: UnservedCityDemandDTO, isArray: true })
  cities!: UnservedCityDemandDTO[];
  @ApiProperty({ type: UnservedDistrictDemandDTO, isArray: true })
  districts!: UnservedDistrictDemandDTO[];
}
