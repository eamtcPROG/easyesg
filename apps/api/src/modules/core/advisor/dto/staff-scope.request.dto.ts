import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsUUID } from 'class-validator';

/** The most clients one staff scope may name — a cost bound above any roster the Advisor plan sells. */
export const STAFF_SCOPE_CLIENTS_MAX = 500;

/** A staff member's client scope, replaced whole (UC-197; FR-191; task 116.6). Empty reaches no client. */
export class StaffScopeRequestDto {
  @ApiProperty({ type: [String], format: 'uuid', maxItems: STAFF_SCOPE_CLIENTS_MAX })
  @IsArray()
  @ArrayMaxSize(STAFF_SCOPE_CLIENTS_MAX)
  @IsUUID('all', { each: true })
  clientOrganizationIds!: string[];
}
