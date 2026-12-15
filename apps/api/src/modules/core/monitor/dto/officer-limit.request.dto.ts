import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsUUID, ValidateIf } from 'class-validator';

/** The most clients one limit may name — a cost bound, as the advisor's staff scope has. */
export const OFFICER_LIMIT_CLIENTS_MAX = 500;

/** An officer's limit, replaced whole (UC-217 step 2; FR-214). Null lifts it; an empty list is none. */
export class OfficerLimitRequestDto {
  @ApiProperty({
    type: [String],
    format: 'uuid',
    nullable: true,
    maxItems: OFFICER_LIMIT_CLIENTS_MAX,
    description: 'Exactly the clients the officer follows; an empty list is none, and null lifts the limit — every client.',
  })
  @ValidateIf((_, value) => value !== null)
  @IsArray()
  @ArrayMaxSize(OFFICER_LIMIT_CLIENTS_MAX)
  @IsUUID('all', { each: true })
  clientOrganizationIds!: string[] | null;
}
