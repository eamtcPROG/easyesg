import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { SeatConsumption } from '../models/seat-consumption.model';

/**
 * S-16's seat region on the wire (task 142; UX-50, UX-52).
 *
 * **Two numbers and no plan.** No plan is named here and no upgrade path offered; the ceiling is the
 * port's answer on `org.seats.max` (task 54.2), absent where the plan sets none.
 */
export class SeatConsumptionResponseDto {
  @ApiPropertyOptional({
    type: Number,
    example: 10,
    description:
      'How many people the organization may have — active members and pending invitations ' +
      'together — as its plan sets it. Absent when the plan sets no ceiling, as with billing ' +
      'disabled: every invitation is then admitted, and the count below is the whole answer.',
  })
  allowance?: number;

  @ApiProperty({
    type: Number,
    example: 4,
    description:
      'Seats held now: every active member plus every pending invitation, including invitations ' +
      'whose link has lapsed — they hold their seat until revoked. Equals the unfiltered total of ' +
      'GET /access, because it counts the same rows.',
  })
  used: number;

  constructor(consumption: SeatConsumption) {
    if (consumption.allowance !== undefined) this.allowance = consumption.allowance;
    this.used = consumption.used;
  }
}
