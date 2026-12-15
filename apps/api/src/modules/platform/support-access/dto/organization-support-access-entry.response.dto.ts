import { ApiProperty } from '@nestjs/swagger';
import type { OrganizationSupportAccessEntry } from '../models/support-access-request.model';
import { SupportAccessAccessResponseDto, SupportAccessDecisionResponseDto } from './support-access-log-entry.response.dto';
import { SupportAccessRequestResponseDto } from './support-access-request.response.dto';

/**
 * A request or grant as S-16's *Support access* lists it (task 238; FR-79 behaviour 6 as amended): what A-07's log
 * shows of it, less the organization the reader already is — and every read made under it, which the organization sees
 * since this task.
 */
export class OrganizationSupportAccessEntryResponseDto extends SupportAccessRequestResponseDto {
  @ApiProperty({
    type: SupportAccessDecisionResponseDto,
    nullable: true,
    description: 'The organization’s answer, where one came before the request lapsed; a grant given with a request is its own.',
  })
  readonly decision: SupportAccessDecisionResponseDto | null;

  @ApiProperty({
    type: SupportAccessDecisionResponseDto,
    nullable: true,
    description: 'The end that came while the grant was running, from either realm.',
  })
  readonly ended: SupportAccessDecisionResponseDto | null;

  @ApiProperty({
    type: [SupportAccessAccessResponseDto],
    description: 'Every read made under the grant, oldest first: the operator, what was opened and when.',
  })
  readonly accesses: SupportAccessAccessResponseDto[];

  constructor(entry: OrganizationSupportAccessEntry) {
    super(entry);
    this.decision = entry.decision === null ? null : new SupportAccessDecisionResponseDto(entry.decision);
    this.ended = entry.ended === null ? null : new SupportAccessDecisionResponseDto(entry.ended);
    this.accesses = entry.accesses.map((access) => new SupportAccessAccessResponseDto(access));
  }
}
