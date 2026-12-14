import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import type { EpochMillis } from '@api/contracts/types/time';
import { SUPPORT_TOPIC, type SupportTopic } from '../models/support-request.model';
import {
  SUPPORT_REQUEST_STATUS,
  type SupportRequestOnConsole,
  type SupportRequestStatus,
} from '../models/support-request-status.model';
import { SupportRequestStandingDto } from './support-request-standing.dto';

/**
 * A-22 on the wire (task 239; `architecture.md` §12.5.6's task-239 row (5)) — a request as support lists it, and the
 * mark an operator sets.
 */
export class ConsoleSupportRequestDto extends SupportRequestStandingDto {
  @ApiProperty({ format: 'uuid', description: 'The request’s id, which a mark names.' })
  readonly id: string;

  @ApiProperty({ enum: Object.values(SUPPORT_TOPIC), description: 'What the sender said it is about.' })
  readonly topic: SupportTopic;

  @ApiProperty({ description: 'The sender’s name as the request carried it.' })
  readonly senderName: string;

  @ApiProperty({ type: String, nullable: true, description: 'The organization it was sent for, as then named; null for a visitor.' })
  readonly organizationName: string | null;

  @ApiProperty({ type: 'integer', description: 'Unix epoch milliseconds when it was sent.' })
  readonly sentAt: EpochMillis;

  @ApiProperty({
    description:
      'Whether an account sent it. Where none did, whoever wrote only typed the address, so a request about the ' +
      'account’s data is confirmed by writing to it first.',
  })
  readonly sentSignedIn: boolean;

  constructor(request: SupportRequestOnConsole) {
    super(request);
    this.id = request.id;
    this.topic = request.topic;
    this.senderName = request.senderName;
    this.organizationName = request.organizationName;
    this.sentAt = request.sentAt.getTime();
    this.sentSignedIn = request.sentSignedIn;
  }
}

export class MarkSupportRequestDto {
  @ApiProperty({ enum: Object.values(SUPPORT_REQUEST_STATUS), description: 'The status to set — any but the one it has.' })
  @IsIn(Object.values(SUPPORT_REQUEST_STATUS))
  status!: SupportRequestStatus;
}
