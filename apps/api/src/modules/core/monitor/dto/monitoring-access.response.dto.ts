import { ApiProperty } from '@nestjs/swagger';
import { RELATIONSHIP_STATE, type RelationshipState } from '@api/modules/core/advisor/models/advisor-relationship.model';
import { LegalDateDto } from '@api/modules/core/period/dto/reporting-period.dto';
import type { MonitorPerson, MonitoringAccess, MonitoringAccessEntry } from '../models/monitoring-access.model';
import { ClientReportRequestDto } from './client-report-request.response.dto';

/** A person of the monitoring organization as the client is shown them. */
export class MonitorPersonDto {
  @ApiProperty({ description: 'The person’s name, or their address where they gave none.' })
  displayName: string;

  @ApiProperty({ format: 'email' })
  email: string;

  constructor(person: MonitorPerson) {
    this.displayName = person.displayName;
    this.email = person.email;
  }
}

/**
 * A monitoring relationship as its client reads it after an act (task 246.1; FR-218, FR-219). Instants are epoch
 * milliseconds; the last day is a legal date with its zone.
 */
export class MonitoringAccessResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid', description: 'The monitoring organization.' })
  monitorOrganizationId: string;

  @ApiProperty({ enum: Object.values(RELATIONSHIP_STATE) })
  state: RelationshipState;

  @ApiProperty({ type: LegalDateDto, nullable: true, description: 'The access’s last day, included; null for none.' })
  expiresOn: LegalDateDto | null;

  @ApiProperty({ type: String, nullable: true, description: 'Why the organization declined, where it said.' })
  declineReason: string | null;

  @ApiProperty({ type: 'integer', description: 'When the monitoring organization asked — epoch milliseconds.' })
  requestedAt: number;

  @ApiProperty({ type: 'integer', description: 'When the state last moved — epoch milliseconds.' })
  stateChangedAt: number;

  constructor(access: MonitoringAccess) {
    this.id = access.id;
    this.monitorOrganizationId = access.monitorOrganizationId;
    this.state = access.state;
    this.expiresOn = access.expiresOn === null ? null : { ...access.expiresOn };
    this.declineReason = access.declineReason;
    this.requestedAt = access.requestedAt.getTime();
    this.stateChangedAt = access.stateChangedAt.getTime();
  }
}

/**
 * One entry of S-16's *Monitoring access* region (task 246.2; FR-220): the relationship, its **state as read today**, and
 * what the client reads of the monitor — inside the monitor's own scoped query (§12.5.6's task-246 row (3)).
 */
export class MonitoringAccessEntryDto extends MonitoringAccessResponseDto {
  @ApiProperty({
    enum: [RELATIONSHIP_STATE.PENDING, RELATIONSHIP_STATE.ACTIVE, RELATIONSHIP_STATE.DECLINED],
    description: 'Waiting, granted or declined — access past its last day is no longer listed.',
  })
  declare state: RelationshipState;

  @ApiProperty({ description: 'The monitoring organization’s name as its record reads now.' })
  monitorName: string;

  @ApiProperty({
    type: MonitorPersonDto,
    nullable: true,
    description: 'Who at the monitoring organization asked — null where that account no longer exists.',
  })
  requester: MonitorPersonDto | null;

  @ApiProperty({
    type: [MonitorPersonDto],
    description:
      'The people able to open the organization’s report today — the monitoring organization’s administrators and ' +
      'each officer it has not limited to other clients — A to Z. Empty unless access is granted.',
  })
  openers: MonitorPersonDto[];

  @ApiProperty({
    type: [ClientReportRequestDto],
    description: 'The organization’s open report requests, soonest due first. Empty unless access is granted.',
  })
  requests: ClientReportRequestDto[];

  constructor(entry: MonitoringAccessEntry) {
    super(entry.access);
    this.monitorName = entry.monitor.monitorName;
    this.requester = entry.monitor.requester === null ? null : new MonitorPersonDto(entry.monitor.requester);
    this.openers = entry.monitor.openers.map((person) => new MonitorPersonDto(person));
    this.requests = entry.requests.map((request) => new ClientReportRequestDto(request));
  }
}
