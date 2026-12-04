import { ApiProperty } from '@nestjs/swagger';
import { RELATIONSHIP_STATE, type RelationshipState } from '../models/advisor-relationship.model';
import type { ClientAccessEntry, FirmPerson } from '../models/client-access.model';
import { AdvisorRelationshipResponseDto } from './advisor-relationship.response.dto';
import { RosterEntityDto } from './roster.response.dto';

/** A person of the firm as the client is shown them: their name — their address where they gave none — and address. */
export class FirmPersonDto {
  @ApiProperty({ description: 'The person’s name, or their address where they gave none.' })
  displayName: string;

  @ApiProperty({ format: 'email' })
  email: string;

  constructor(person: FirmPerson) {
    this.displayName = person.displayName;
    this.email = person.email;
  }
}

/**
 * One entry of S-16's *Advisor access* region (task 119.2; FR-198): the relationship, its **state as read today**, and
 * what the client reads of the firm — inside the firm's own scoped query (§12.5.6's task-119 row (1)).
 */
export class ClientAccessEntryDto extends AdvisorRelationshipResponseDto {
  @ApiProperty({
    enum: [RELATIONSHIP_STATE.PENDING, RELATIONSHIP_STATE.ACTIVE, RELATIONSHIP_STATE.DECLINED],
    description: 'Waiting, granted or declined — a grant past its last day is no longer listed.',
  })
  declare state: RelationshipState;

  @ApiProperty({ description: 'The firm’s name as its record reads now.' })
  firmName: string;

  @ApiProperty({
    type: FirmPersonDto,
    nullable: true,
    description: 'Who at the firm asked — null where that account no longer exists.',
  })
  requester: FirmPersonDto | null;

  @ApiProperty({
    type: [FirmPersonDto],
    description:
      'The people able to enter the organization today — the firm’s administrators and the staff whose client scope ' +
      'names it — A to Z. Empty unless the access is granted.',
  })
  enterers: FirmPersonDto[];

  @ApiProperty({ type: [RosterEntityDto], description: 'The entities the grant covers, by name. Empty unless granted.' })
  entities: RosterEntityDto[];

  constructor(entry: ClientAccessEntry) {
    super(entry.relationship);
    this.firmName = entry.firm.firmName;
    this.requester = entry.firm.requester === null ? null : new FirmPersonDto(entry.firm.requester);
    this.enterers = entry.firm.enterers.map((person) => new FirmPersonDto(person));
    this.entities = entry.entities.map((entity) => new RosterEntityDto(entity));
  }
}

/** The access code as its one reader is shown it (task 119.5): grouped for reading, and when it stops working. */
export class AccessCodeResponseDto {
  @ApiProperty({
    example: 'K7MD-2QXP-9F3A',
    description: 'The code, in three groups of four. Shown this once: it is stored only as a hash.',
  })
  code: string;

  @ApiProperty({ type: 'integer', description: 'When the code stops working — epoch milliseconds.' })
  expiresAt: number;

  constructor(generated: { readonly code: string; readonly expiresAt: Date }) {
    this.code = generated.code;
    this.expiresAt = generated.expiresAt.getTime();
  }
}
