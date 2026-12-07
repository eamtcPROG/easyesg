import { ApiProperty } from '@nestjs/swagger';
import { RELATIONSHIP_STATE, type RelationshipState } from '@api/modules/core/advisor/models/advisor-relationship.model';
import { LegalDateDto } from '@api/modules/core/period/dto/reporting-period.dto';
import type { MonitorRelationship } from '../models/monitor-relationship.model';

/** One entry of the monitor's roster (FR-216; S-44; task 245.1). */
export class MonitorRelationshipResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'The client organization; null while the request waits for the company to register.',
  })
  clientOrganizationId: string | null;

  @ApiProperty({
    description: 'The client’s name — as the monitor typed it while the request waits, the organization’s own once bound.',
  })
  clientName: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The address invited to register, while the request waits; null otherwise.',
  })
  invitedEmail: string | null;

  @ApiProperty({ enum: Object.values(RELATIONSHIP_STATE) })
  state: RelationshipState;

  @ApiProperty({ type: LegalDateDto, nullable: true, description: 'The grant’s last day, included; null for none.' })
  expiresOn: LegalDateDto | null;

  @ApiProperty({ type: 'integer', description: 'When the monitor asked — epoch milliseconds.' })
  requestedAt: number;

  @ApiProperty({ type: 'integer', description: 'When the state last moved — epoch milliseconds.' })
  stateChangedAt: number;

  constructor(relationship: MonitorRelationship) {
    this.id = relationship.id;
    this.clientOrganizationId = relationship.clientOrganizationId;
    this.clientName = relationship.clientName;
    this.invitedEmail = relationship.invitedEmail;
    this.state = relationship.state;
    this.expiresOn = relationship.expiresOn === null ? null : { ...relationship.expiresOn };
    this.requestedAt = relationship.requestedAt.getTime();
    this.stateChangedAt = relationship.stateChangedAt.getTime();
  }
}
