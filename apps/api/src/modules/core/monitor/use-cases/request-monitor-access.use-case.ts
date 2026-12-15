import type { Clock } from '@api/contracts/clock.port';
import { MONITORING_NOTICE } from '@api/contracts/monitoring-notice';
import type { Locale } from '@easyesg/i18n';
import { REQUEST_OUTCOME, refusalOf, type RequestOutcome } from '@api/modules/core/advisor/domain/request-outcome';
import type {
  AdvisorClientCandidate,
  AdvisorClientDirectory,
} from '@api/modules/core/advisor/interfaces/advisor-client-directory.interface';
import { organizationNameKey } from '@api/modules/core/organization/domain/organization-name-key';
import { holdsReports } from '@api/modules/core/organization/domain/organization-type';
import type { OrganizationStore } from '@api/modules/core/organization/interfaces/organization-store.interface';
import {
  MonitorInvitationCapError,
  MonitorRelationshipOpenError,
  MonitorRequestThrottledError,
  MonitorRequestsUnavailableError,
} from '../errors/monitor.errors';
import type { MonitorInvitations } from '../interfaces/monitor-invitations.interface';
import type { MonitoringAnnouncements } from '../interfaces/monitoring-announcements.interface';
import type { MonitorRequestLimits } from '../interfaces/monitor-request-limits.interface';
import type { MonitorClientKey, MonitorRequestStore } from '../interfaces/monitor-request-store.interface';
import { MONITOR_REQUEST_OUTCOME, type MonitorRequestOutcome } from '../models/monitor-relationship.model';
import { admitMonitor } from './admit-monitor';
import { changeOfRelationship } from '../domain/request-change';

/** UC-218's command: the company's name as easyESG holds it, an administrator's address, and the request's language. */
export interface RequestMonitorAccessCommand {
  readonly name: string;
  readonly email: string;
  /** The language the invitation is written in, where nothing matches (§12.5.6's task-245 row (11)). */
  readonly locale: Locale;
}

/**
 * UC-218 — a monitoring organization's Administrator adds a client (FR-215; task 245.1; `architecture.md` §12.5.6's
 * task-245 row (1) … (5)).
 *
 * **Both the name and the address must match**: a `pending` relationship is created to each organization the address's
 * active account administers whose type holds reports and whose name, folded, is the typed one — each judged on its own
 * for an open relationship and the throttle, as the advisor's request judges its candidates (`refusalOf`). Where nothing
 * matches, the request **waits**, naming no organization, and the address is invited to register; the day's cap and the
 * throttle per address hold first. **The answer says which happened** (row (5)).
 *
 * **Everything is judged under the monitor's lock**, so two requests of one monitor cannot both take the day's last
 * invitation, nor both create a waiting request to one address.
 *
 * **Each request created is announced on the same transaction** (task 251.1; FR-228 behaviour 2): the client's
 * Administrators are told a monitor asked. A waiting request is not — its invitation is the telling, and the relationship
 * it becomes at a founding or a rename tells no one again (§12.5.6's task-251 row (2)).
 */
export class RequestMonitorAccess {
  constructor(
    private readonly organizations: OrganizationStore,
    private readonly directory: AdvisorClientDirectory,
    private readonly store: MonitorRequestStore,
    private readonly limits: MonitorRequestLimits,
    private readonly invitations: MonitorInvitations,
    private readonly now: Clock,
    private readonly announcements: MonitoringAnnouncements,
  ) {}

  async execute(command: RequestMonitorAccessCommand): Promise<MonitorRequestOutcome> {
    const monitor = await admitMonitor(this.organizations);

    const windowMs = this.limits.windowMs();
    const perDay = this.limits.invitationsPerDay();
    if (windowMs === null || perDay === null) throw new MonitorRequestsUnavailableError();

    const nameKey = organizationNameKey(command.name);
    const candidates = (await this.directory.administeredBy({ email: command.email })).filter(
      (candidate) => candidate.organizationId !== monitor.id && named({ candidate, nameKey }),
    );

    await this.store.lockMonitor();
    if (candidates.length === 0) {
      await this.invite({ command, nameKey, windowMs, perDay, monitorName: monitor.name });
      return MONITOR_REQUEST_OUTCOME.INVITED;
    }

    const outcomes: RequestOutcome[] = [];
    for (const candidate of candidates) outcomes.push(await this.judge({ candidate, windowMs, monitorOrganizationId: monitor.id }));
    const refusal = refusalOf(outcomes);
    if (refusal === REQUEST_OUTCOME.OPEN) throw new MonitorRelationshipOpenError();
    if (refusal === REQUEST_OUTCOME.THROTTLED) throw new MonitorRequestThrottledError();
    return MONITOR_REQUEST_OUTCOME.REQUESTED;
  }

  private async judge(input: {
    readonly candidate: AdvisorClientCandidate;
    readonly windowMs: number;
    readonly monitorOrganizationId: string;
  }): Promise<RequestOutcome> {
    const clientOrganizationId = input.candidate.organizationId;
    const refusal = await this.refusal({ key: { clientOrganizationId }, windowMs: input.windowMs });
    if (refusal !== null) return refusal;
    const created = await this.store.createPending({ clientOrganizationId, clientName: input.candidate.name });
    if (created === null) return REQUEST_OUTCOME.OPEN;
    await this.announcements.announce(
      changeOfRelationship({
        notice: MONITORING_NOTICE.ACCESS_REQUESTED,
        relationshipId: created,
        monitorOrganizationId: input.monitorOrganizationId,
        clientOrganizationId,
      }),
    );
    return REQUEST_OUTCOME.CREATED;
  }

  private async invite(input: {
    readonly command: RequestMonitorAccessCommand;
    readonly nameKey: string;
    readonly windowMs: number;
    readonly perDay: number;
    readonly monitorName: string;
  }): Promise<void> {
    const { command } = input;
    const refusal = await this.refusal({ key: { email: command.email }, windowMs: input.windowMs });
    if (refusal === REQUEST_OUTCOME.OPEN) throw new MonitorRelationshipOpenError();
    if (refusal === REQUEST_OUTCOME.THROTTLED) throw new MonitorRequestThrottledError();
    if ((await this.store.invitationsToday()) >= input.perDay) throw new MonitorInvitationCapError();

    const relationshipId = await this.store.createWaiting({
      email: command.email,
      clientName: command.name,
      nameKey: input.nameKey,
    });
    if (relationshipId === null) throw new MonitorRelationshipOpenError();
    await this.invitations.invite({
      relationshipId,
      monitorName: input.monitorName,
      clientName: command.name,
      email: command.email,
      locale: command.locale,
    });
  }

  /** The open relationship, then the throttle — the two refusals one client can meet (row (3)). */
  private async refusal(input: { readonly key: MonitorClientKey; readonly windowMs: number }): Promise<RequestOutcome | null> {
    if (await this.store.hasOpen(input.key)) return REQUEST_OUTCOME.OPEN;
    const last = await this.store.lastRequestedAt(input.key);
    if (last !== null && this.now().getTime() - last.getTime() < input.windowMs) return REQUEST_OUTCOME.THROTTLED;
    return null;
  }
}

/** Whether an organization the address administers is the one the monitor named, and may be a client (row (1)). */
const named = (input: { readonly candidate: AdvisorClientCandidate; readonly nameKey: string }): boolean =>
  holdsReports(input.candidate.type) && organizationNameKey(input.candidate.name) === input.nameKey;
