import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsString } from 'class-validator';

export class WorkerCoverageDTO {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  cityId?: number;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  cityNameAr?: string;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  cityNameEn?: string;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  cityNameBn?: string;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  cityNameHi?: string;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  cityNameUr?: string;
  @ApiProperty({ required: false, nullable: true })
  @IsOptional()
  @IsString()
  districtId?: string | null;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  districtNameAr?: string;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  districtNameEn?: string;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  districtNameBn?: string;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  districtNameHi?: string;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  districtNameUr?: string;
}
