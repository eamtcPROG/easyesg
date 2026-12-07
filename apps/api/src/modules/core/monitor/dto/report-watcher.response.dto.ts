import { ApiProperty } from '@nestjs/swagger';

/** An organization able to see a report as it is filled in (FR-222 behaviour 5; task 247.1; S-07's notice). */
export class ReportWatcherDto {
  @ApiProperty({ description: 'The monitoring organization’s name as its record reads now.' })
  name: string;

  constructor(name: string) {
    this.name = name;
  }
}
