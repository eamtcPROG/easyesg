import { ApiProperty } from '@nestjs/swagger';
import type { EpochMillis } from '@api/contracts/types/time';
import { SUPPORT_ACCESS_ENTRY_KIND } from '../models/support-access-log.model';
import {
  SUPPORT_ACCESS_ORIGIN,
  SUPPORT_ACCESS_STATE,
  type SupportAccessOrigin,
  type SupportAccessReport,
  type SupportAccessRequest,
  type SupportAccessState,
} from '../models/support-access-request.model';

/** The one report a grant given with a support request opens (task 238). */
export class SupportAccessReportResponseDto {
  @ApiProperty({ format: 'uuid' })
  readonly id: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The entity the request named, as it was when sent; null where the reader cannot see the request.',
  })
  readonly entityName: string | null;

  @ApiProperty({ type: Number, nullable: true, example: 2026, description: 'The fiscal year the request named.' })
  readonly fiscalYear: number | null;

  constructor(report: SupportAccessReport) {
    this.id = report.id;
    this.entityName = report.entityName;
    this.fiscalYear = report.fiscalYear;
  }
}

/**
 * A support-access request as it stands (task 67.9; UC-85) — what the organization's banner shows, and the part
 * of A-07's log entry every reader shares. Instants are epoch milliseconds, converted here and nowhere else.
 */
export class SupportAccessRequestResponseDto {
  @ApiProperty({ format: 'uuid' })
  readonly id: string;

  @ApiProperty({
    enum: Object.values(SUPPORT_ACCESS_ORIGIN),
    description:
      'operator_request — a Platform Administrator asked and the organization answered: 60 minutes, every report; ' +
      'support_request — an Organization Administrator gave it with a request to support: 24 hours, one report (task 238).',
  })
  readonly origin: SupportAccessOrigin;

  @ApiProperty({ format: 'uuid' })
  readonly organizationId: string;

  @ApiProperty({
    type: String,
    nullable: true,
    format: 'email',
    description:
      'The Platform Administrator who asked — the address the organization is shown — or, for a grant given with a ' +
      'request, the Organization Administrator who gave it. Null for an account since removed.',
  })
  readonly requesterEmail: string | null;

  @ApiProperty({ example: 'SR-000042' })
  readonly ticketReference: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Why access is asked for, as the operator wrote it for the organization; null for a grant given with a request.',
  })
  readonly reason: string | null;

  @ApiProperty({
    type: SupportAccessReportResponseDto,
    nullable: true,
    description: 'The one report a grant given with a request opens; null for an operator’s, which opens every report.',
  })
  readonly report: SupportAccessReportResponseDto | null;

  @ApiProperty({
    enum: Object.values(SUPPORT_ACCESS_STATE),
    description:
      'awaiting — nobody has answered, for up to 24 hours; active — granted and within its time (60 minutes, or 24 ' +
      'hours for a grant given with a request); declined; lapsed — nobody answered in time; ended — granted, then ' +
      'ended early; expired — its time ran out.',
  })
  readonly state: SupportAccessState;

  @ApiProperty({ type: Number, description: 'Unix epoch milliseconds when the request was raised.' })
  readonly requestedAt: EpochMillis;

  @ApiProperty({
    type: Number,
    description: 'Unix epoch milliseconds when an unanswered request stops waiting — 24 hours after it was raised.',
  })
  readonly lapsesAt: EpochMillis;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Unix epoch milliseconds when the organization granted it; null for a request never granted.',
  })
  readonly grantedAt: EpochMillis | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description:
      'Unix epoch milliseconds when the grant runs out — 60 minutes, or 24 hours for one given with a request; null for ' +
      'a request never granted.',
  })
  readonly expiresAt: EpochMillis | null;

  constructor(request: SupportAccessRequest) {
    this.id = request.id;
    this.origin = request.origin;
    this.organizationId = request.organizationId;
    this.requesterEmail = request.requesterEmail;
    this.ticketReference = request.ticketReference;
    this.reason = request.reason;
    this.report = request.report === null ? null : new SupportAccessReportResponseDto(request.report);
    this.state = request.state;
    this.requestedAt = request.requestedAt.getTime();
    this.lapsesAt = request.lapsesAt.getTime();
    this.grantedAt =
      request.decision?.kind === SUPPORT_ACCESS_ENTRY_KIND.GRANT ? request.decision.occurredAt.getTime() : null;
    this.expiresAt = request.expiresAt?.getTime() ?? null;
  }
}
