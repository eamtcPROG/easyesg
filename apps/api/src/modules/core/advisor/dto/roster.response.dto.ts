import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RELATIONSHIP_STATE, type RelationshipState } from '../models/advisor-relationship.model';
import type { ClientQuota, NamedEntity, Roster, RosterEntry } from '../models/roster.model';
import { AdvisorRelationshipResponseDto } from './advisor-relationship.response.dto';

/** One of a client's reporting entities the grant opens, named as the client's own read names it. */
export class RosterEntityDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;

  constructor(entity: NamedEntity) {
    this.id = entity.id;
    this.name = entity.name;
  }
}

/**
 * One relationship on S-40 (task 118.1; FR-193): the relationship as both sides read it, its **state as read today** —
 * an `active` grant past its last day reads `expired` before the night's job records it — and what an active one opens.
 */
export class RosterEntryDto extends AdvisorRelationshipResponseDto {
  @ApiProperty({
    enum: Object.values(RELATIONSHIP_STATE),
    description: 'The state as read today: an active grant past its last day reads expired.',
  })
  declare state: RelationshipState;

  @ApiProperty({
    type: [RosterEntityDto],
    nullable: true,
    description:
      'The entities the grant opens, by name — for an active entry alone; null for every other state, and for an ' +
      'active one whose names could not be read.',
  })
  entities: RosterEntityDto[] | null;

  @ApiProperty({ type: 'integer', description: 'How many entities the grant covered — what a closed entry says of it.' })
  entityCount: number;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The client’s plan, as a label key — for an active entry alone; null otherwise and where none is held.',
  })
  plan: string | null;

  constructor(entry: RosterEntry) {
    super(entry.relationship);
    this.state = entry.state;
    this.entities = entry.entities === null ? null : entry.entities.map((entity) => new RosterEntityDto(entity));
    this.entityCount = entry.entityCount;
    this.plan = entry.plan;
  }
}

/** The client quota (182/149): waiting and granted relationships, and the plan's ceiling where it sets one. */
export class ClientQuotaDto {
  @ApiPropertyOptional({
    type: 'integer',
    description: 'How many clients the plan admits at once, waiting and granted together. Absent where it sets no ceiling.',
  })
  allowance?: number;

  @ApiProperty({ type: 'integer', description: 'The firm’s waiting and granted relationships now.' })
  used: number;

  constructor(quota: ClientQuota) {
    if (quota.allowance !== undefined) this.allowance = quota.allowance;
    this.used = quota.used;
  }
}

/** S-40's roster on the wire (task 118.1). */
export class RosterResponseDto {
  @ApiProperty({ type: [RosterEntryDto], description: 'Every relationship, by client name, newest first within one.' })
  entries: RosterEntryDto[];

  @ApiProperty({ type: ClientQuotaDto })
  quota: ClientQuotaDto;

  constructor(roster: Roster) {
    this.entries = roster.entries.map((entry) => new RosterEntryDto(entry));
    this.quota = new ClientQuotaDto(roster.quota);
  }
}
