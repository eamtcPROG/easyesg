import type { Clock } from '@api/contracts/clock.port';
import { MONITORING_NOTICE } from '@api/contracts/monitoring-notice';
import { stateAsRead } from '@api/modules/core/advisor/domain/state-as-read';
import { RELATIONSHIP_STATE } from '@api/modules/core/advisor/models/advisor-relationship.model';
import type { OrganizationStore } from '@api/modules/core/organization/interfaces/organization-store.interface';
import { MonitorRelationshipNotFoundError, MonitorStateConflictError } from '../errors/monitor.errors';
import { changeOfRequest } from '../domain/request-change';
import type { MonitoringAnnouncements } from '../interfaces/monitoring-announcements.interface';
import type { MonitorRelationshipStore } from '../interfaces/monitor-relationship-store.interface';
import type { OfficerLimitStore } from '../interfaces/officer-limit-store.interface';
import type { ReportRequestStore, RequestTerms } from '../interfaces/report-request-store.interface';
import type { ReportRequest } from '../models/report-request.model';
import { admitTerms } from './admit-terms';
import { officerReach, reaches, type MonitorActor } from './officer-reach';

export interface AskForReportCommand extends MonitorActor {
  /** The relationships of the clients asked — one or many, each answered separately. */
  readonly relationshipIds: readonly string[];
  readonly terms: RequestTerms;
}

/**
 * UC-225 — the monitor asks one client or many for a report of a year, a scope and a due date (FR-221 behaviour 1 … 3;
 * task 247.1). **One request per client**, each answered separately, **in one statement**: where any client already has
 * an open request for that year, none is recorded (`architecture.md` §12.5.6's task-247 row (b)).
 *
 * Each relationship must be the monitor's, reachable by the asker (row (d)) — else *not found* — and active today
 * (row (c)) — else 409. **Each client's Administrators are told**, each request announced on the same transaction (task
 * 251.1; FR-228 behaviour 2).
 */
export class AskForReport {
  constructor(
    private readonly organizations: OrganizationStore,
    private readonly limits: OfficerLimitStore,
    private readonly relationships: MonitorRelationshipStore,
    private readonly store: ReportRequestStore,
    private readonly now: Clock,
    private readonly announcements: MonitoringAnnouncements,
  ) {}

  async execute(command: AskForReportCommand): Promise<readonly ReportRequest[]> {
    const reach = await officerReach({ organizations: this.organizations, limits: this.limits, actor: command });
    const now = this.now();
    admitTerms({ terms: command.terms, now });

    const asked: { relationshipId: string; clientOrganizationId: string }[] = [];
    for (const relationshipId of new Set(command.relationshipIds)) {
      const relationship = await this.relationships.find({ id: relationshipId });
      const clientOrganizationId = relationship?.clientOrganizationId ?? null;
      if (relationship === null || clientOrganizationId === null || !reaches(reach, clientOrganizationId)) {
        throw new MonitorRelationshipNotFoundError();
      }
      if (stateAsRead({ relationship, now }) !== RELATIONSHIP_STATE.ACTIVE) throw new MonitorStateConflictError();
      asked.push({ relationshipId, clientOrganizationId });
    }
    const created = await this.store.create({ terms: command.terms, relationships: asked, requestedBy: command.accountId });
    for (const request of created) {
      await this.announcements.announce(changeOfRequest({ notice: MONITORING_NOTICE.REPORT_REQUESTED, request }));
    }
    return created;
  }
}
