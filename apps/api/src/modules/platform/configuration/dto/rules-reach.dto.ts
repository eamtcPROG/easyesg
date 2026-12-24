import { ApiProperty } from '@nestjs/swagger';
import type { RuleReach, RuleReachAnswer } from '../models/rules-reach.model';

/** How many a change to a rules set reaches, on the wire (task 296; UX-123). */
export class RuleReachDto {
  @ApiProperty({ type: 'integer', description: 'The organizations with an open report the change reaches.' })
  readonly organizations: number;
  @ApiProperty({ type: 'integer', description: 'The open reports the change reaches.' }) readonly reports: number;

  constructor(reach: RuleReach) {
    this.organizations = reach.organizations;
    this.reports = reach.reports;
  }
}

export class RuleReachResponseDto {
  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'The count to ask after again; null where the reach was found at once.',
  })
  readonly id: string | null;
  @ApiProperty({ type: RuleReachDto, nullable: true, description: 'Null while it is being counted.' })
  readonly reach: RuleReachDto | null;

  constructor(answer: RuleReachAnswer) {
    this.id = answer.id;
    this.reach = answer.reach === null ? null : new RuleReachDto(answer.reach);
  }
}
