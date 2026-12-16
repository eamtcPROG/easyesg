import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsObject, ValidateIf, ValidateNested } from 'class-validator';
import { LegalDateDto } from '@api/modules/core/period/dto/reporting-period.dto';

/**
 * The client's grant of a pending monitoring request (UC-221; FR-218; task 246.1): read-only, with an optional last day
 * and the zone that determines it. No entities: the bound is the report the client names (UC-221's rule).
 */
export class GrantMonitoringAccessRequestDto {
  @ApiProperty({
    type: LegalDateDto,
    nullable: true,
    description: 'The last day the organization may follow the report, included; null for no end. Not before today.',
  })
  // `@ValidateNested` passes a missing value over; this is what refuses one, an explicit `null` being no end (task 285).
  @ValidateIf((_, value) => value !== null)
  @IsObject()
  @ValidateNested()
  @Type(() => LegalDateDto)
  expiresOn!: LegalDateDto | null;
}
