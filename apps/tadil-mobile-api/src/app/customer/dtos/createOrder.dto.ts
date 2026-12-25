import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateOrderDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  addressId!: string;

  @ApiProperty()
  @IsArray()
  items!: any[];

  @ApiProperty()
  @IsArray()
  customItems!: any[];

  @ApiPropertyOptional({
    description:
      'Client checkout attempt. A retry with the same key returns the same order.',
  })
  @IsOptional()
  @IsString()
  checkoutKey?: string;
}
