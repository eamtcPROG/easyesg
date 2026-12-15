import { ApiProperty } from '@nestjs/swagger';
import type { EpochMillis } from '@api/contracts/types/time';
import { SUPPORT_REQUEST_TITLE_MAX } from '../domain/request-title';
import {
  SUPPORT_REQUEST_STATUS,
  type AccountSupportRequests,
  type SupportRequestStanding,
  type SupportRequestStatus,
} from '../models/support-request-status.model';

/**
 * A member's earlier requests on the wire (task 239; `architecture.md` §12.5.6's task-239 row (4)) — S-34's *Your
 * earlier requests*, each its reference, title, status and the time it last moved.
 */
export class SupportRequestStandingDto {
  @ApiProperty({ example: 'SR-000042', description: 'The reference the request was sent under, which a reply quotes.' })
  readonly reference: string;

  @ApiProperty({
    maxLength: SUPPORT_REQUEST_TITLE_MAX,
    description: 'The question’s first line, cut at 80 characters with an ellipsis.',
  })
  readonly title: string;

  @ApiProperty({
    enum: Object.values(SUPPORT_REQUEST_STATUS),
    description: 'Where it stands: open (with support), answered or closed — set by support.',
  })
  readonly status: SupportRequestStatus;

  @ApiProperty({
    type: 'integer',
    description: 'Unix epoch milliseconds when support last changed its status, or when it was sent where support has not.',
  })
  readonly changedAt: EpochMillis;

  constructor(standing: SupportRequestStanding) {
    this.reference = standing.reference;
    this.title = standing.title;
    this.status = standing.status;
    this.changedAt = standing.changedAt.getTime();
  }
}

export class AccountSupportRequestsResponseDto {
  @ApiProperty({ type: 'integer', minimum: 0, description: 'How many requests the account has on record.' })
  readonly total: number;

  @ApiProperty({ type: [SupportRequestStandingDto], description: 'The latest, newest sent first, at most 50.' })
  readonly requests: SupportRequestStandingDto[];

  constructor(listed: AccountSupportRequests) {
    this.total = listed.total;
    this.requests = listed.requests.map((standing) => new SupportRequestStandingDto(standing));
  }
}
