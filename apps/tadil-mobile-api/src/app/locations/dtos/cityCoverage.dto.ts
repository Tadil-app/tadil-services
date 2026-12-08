import { ApiProperty } from '@nestjs/swagger';
import { DisplayCityDTO } from './displayCity.dto';

export class CityCoverageDTO extends DisplayCityDTO {
  @ApiProperty()
  declare isServiceable: boolean;
}
