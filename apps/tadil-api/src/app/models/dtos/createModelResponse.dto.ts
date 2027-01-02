import { ApiProperty } from '@nestjs/swagger';

export class CreateModelResponseDTO {
  @ApiProperty()
  id!: string;
}
