import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsObject, IsUUID, ValidateIf, ValidateNested } from 'class-validator';
import { LegalDateDto } from '@api/modules/core/period/dto/reporting-period.dto';

/** The most reporting entities one grant may name — a cost bound, far above what an SME holds. */
export const GRANT_ENTITIES_MAX = 100;

/**
 * The client's grant of a pending request (UC-201; FR-195; task 116.3): the entities it covers — none is a grant of
 * nothing — and an optional last day with the zone that determines it (182/142).
 */
export class GrantAdvisorAccessRequestDto {
  @ApiProperty({
    type: [String],
    format: 'uuid',
    maxItems: GRANT_ENTITIES_MAX,
    description: 'The organization’s reporting entities the firm may work in. Empty grants access to none.',
  })
  @IsArray()
  @ArrayMaxSize(GRANT_ENTITIES_MAX)
  @IsUUID('all', { each: true })
  entityIds!: string[];

  @ApiProperty({
    type: LegalDateDto,
    nullable: true,
    description: 'The last day the firm may work in the organization, included; null for no end. Not before today.',
  })
  // `@ValidateNested` passes a missing value over; this is what refuses one, an explicit `null` being no end (task 285).
  @ValidateIf((_, value) => value !== null)
  @IsObject()
  @ValidateNested()
  @Type(() => LegalDateDto)
  expiresOn!: LegalDateDto | null;
}
