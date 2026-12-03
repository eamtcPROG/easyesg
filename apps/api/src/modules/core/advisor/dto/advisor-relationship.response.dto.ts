import { ApiProperty } from '@nestjs/swagger';
import { LegalDateDto } from '@api/modules/core/period/dto/reporting-period.dto';
import { RELATIONSHIP_STATE, type AdvisorRelationship, type RelationshipState } from '../models/advisor-relationship.model';

/**
 * An advisor relationship as either side reads it (task 116). Instants are epoch milliseconds; the expiry is a legal
 * date with its zone.
 */
export class AdvisorRelationshipResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid', description: 'The advisor firm.' })
  firmOrganizationId: string;

  @ApiProperty({ format: 'uuid', description: 'The client organization.' })
  clientOrganizationId: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The client’s name as copied when the firm asked and again at each grant.',
  })
  clientName: string | null;

  @ApiProperty({ enum: Object.values(RELATIONSHIP_STATE) })
  state: RelationshipState;

  @ApiProperty({ type: [String], format: 'uuid', description: 'The client’s reporting entities the grant covers.' })
  entityScope: string[];

  @ApiProperty({ type: LegalDateDto, nullable: true, description: 'The grant’s last day, included; null for none.' })
  expiresOn: LegalDateDto | null;

  @ApiProperty({ type: String, nullable: true, description: 'Why the client declined, where it said.' })
  declineReason: string | null;

  @ApiProperty({ type: 'integer', description: 'When the firm asked — epoch milliseconds.' })
  requestedAt: number;

  @ApiProperty({ type: 'integer', description: 'When the state last moved — epoch milliseconds.' })
  stateChangedAt: number;

  constructor(relationship: AdvisorRelationship) {
    this.id = relationship.id;
    this.firmOrganizationId = relationship.firmOrganizationId;
    this.clientOrganizationId = relationship.clientOrganizationId;
    this.clientName = relationship.clientName;
    this.state = relationship.state;
    this.entityScope = [...relationship.entityScope];
    this.expiresOn = relationship.expiresOn === null ? null : { ...relationship.expiresOn };
    this.declineReason = relationship.declineReason;
    this.requestedAt = relationship.requestedAt.getTime();
    this.stateChangedAt = relationship.stateChangedAt.getTime();
  }
}
