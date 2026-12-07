import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

/** UC-227's answer (FR-222; task 247.1): the one report of the company's that answers the request. */
export class NameReportRequestDto {
  @ApiProperty({ format: 'uuid', description: 'One of the company’s reports, of the year asked and the scope asked or wider.' })
  @IsUUID()
  reportId!: string;
}
