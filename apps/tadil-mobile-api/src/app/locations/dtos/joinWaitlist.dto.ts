import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class JoinWaitlistDto {
  @ApiProperty({ description: 'City the user wants to be notified about' })
  cityId!: number;

  @ApiPropertyOptional({
    description: 'Optional phone so ops can contact them when the city opens',
  })
  phone?: string;
}
