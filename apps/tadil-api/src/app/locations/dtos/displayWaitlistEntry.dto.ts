import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class DisplayWaitlistEntryDTO {
  @ApiProperty()
  id!: string;
  @ApiProperty()
  cityId!: number;
  @ApiProperty()
  cityNameEn!: string;
  @ApiProperty()
  cityNameAr!: string;
  @ApiPropertyOptional({ nullable: true, type: String })
  phone!: string | null;
  @ApiProperty()
  createdAt!: string;
}
