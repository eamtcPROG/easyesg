import { Injectable } from '@nestjs/common';
import { requestContext } from '@api/infrastructure/persistence/request-context';
import type { EndMonitorRelationshipCommand } from '../use-cases/end-monitor-relationship.use-case';
import type { MonitorRelationship, MonitorRequestOutcome, OfficerLimit } from '../models/monitor-relationship.model';
import { EndMonitorRelationship } from '../use-cases/end-monitor-relationship.use-case';
import { ListOfficerLimits } from '../use-cases/list-officer-limits.use-case';
import { ReadMonitorRoster } from '../use-cases/read-monitor-roster.use-case';
import { RequestMonitorAccess, type RequestMonitorAccessCommand } from '../use-cases/request-monitor-access.use-case';
import { SetOfficerLimit, type SetOfficerLimitCommand } from '../use-cases/set-officer-limit.use-case';
import { isMembershipRole } from '@api/modules/identity/membership/models/membership.model';

/**
 * The monitor's side (FR-213 … FR-217; task 245): adding a client, the roster, ending a relationship and the officers'
 * limits. What the request carries ambiently — the reader, their role, the negotiated language — is resolved here.
 */
@Injectable()
export class MonitorService {
  constructor(
    private readonly requestAccess: RequestMonitorAccess,
    private readonly endRelationship: EndMonitorRelationship,
    private readonly readRoster: ReadMonitorRoster,
    private readonly listLimits: ListOfficerLimits,
    private readonly setLimit: SetOfficerLimit,
  ) {}

  request(input: Omit<RequestMonitorAccessCommand, 'locale'>): Promise<MonitorRequestOutcome> {
    const context = requestContext();
    if (context === undefined) throw new Error('A monitor request reached its service outside a request.');
    return this.requestAccess.execute({ ...input, locale: context.locale });
  }

  end(input: Omit<EndMonitorRelationshipCommand, 'accountId'>): Promise<MonitorRelationship> {
    const context = requestContext();
    if (context?.actorId === undefined) throw new Error('A monitor relationship was ended without a resolved member.');
    return this.endRelationship.execute({ ...input, accountId: context.actorId });
  }

  roster(): Promise<readonly MonitorRelationship[]> {
    const context = requestContext();
    // A monitor's own route admits its members alone, never the carried `monitor` role (task 248.1).
    if (context?.actorId === undefined || !isMembershipRole(context.role)) {
      throw new Error('The monitor roster was read without a resolved member.');
    }
    return this.readRoster.execute({ accountId: context.actorId, role: context.role });
  }

  limits(): Promise<readonly OfficerLimit[]> {
    return this.listLimits.execute();
  }

  limit(input: SetOfficerLimitCommand): Promise<readonly string[] | null> {
    return this.setLimit.execute(input);
  }
}
