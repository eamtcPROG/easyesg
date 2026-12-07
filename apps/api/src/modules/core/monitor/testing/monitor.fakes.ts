import type { FirmWork } from '@api/contracts/firm-work.port';
import type { LegalDate } from '@api/contracts/types/time';
import { RELATIONSHIP_STATE, type RelationshipState } from '@api/modules/core/advisor/models/advisor-relationship.model';
import type { MembershipRole } from '@api/modules/identity/membership/models/membership.model';
import type { MonitorClientInvited } from '../constants/monitor.constants';
import type { MonitorInvitations } from '../interfaces/monitor-invitations.interface';
import type { MonitorReads } from '../interfaces/monitor-reads.interface';
import type { MonitoringAccessStore } from '../interfaces/monitoring-access-store.interface';
import type { MonitorRelationshipStore } from '../interfaces/monitor-relationship-store.interface';
import type { MonitorRequestLimits } from '../interfaces/monitor-request-limits.interface';
import type { MonitorClientKey, MonitorRequestStore } from '../interfaces/monitor-request-store.interface';
import type { OfficerLimitStore } from '../interfaces/officer-limit-store.interface';
import type { MonitorRelationship, OfficerLimit } from '../models/monitor-relationship.model';
import type { MonitorSide, MonitoringAccess } from '../models/monitoring-access.model';

/**
 * In-memory doubles for the monitoring use-case specs (tasks 245, 246) — no database, no container. Which rows a statement
 * may read or bind is the row policy's, asserted end to end in `monitor-relationship.e2e-spec.ts`.
 */

export const MONITOR_ID = '00000000-0000-0000-0000-0000000000b1';
export const CLIENT_ID = '00000000-0000-0000-0000-00000000c001';

/** When each fake relationship was asked for, and last changed. */
const REQUESTED_AT = '2026-12-01T09:00:00.000Z';

export const aMonitorRelationship = (overrides: Partial<MonitorRelationship> = {}): MonitorRelationship => ({
  id: 'relationship-1',
  clientOrganizationId: CLIENT_ID,
  clientName: 'Fabrica de Cașcaval',
  invitedEmail: null,
  state: RELATIONSHIP_STATE.PENDING,
  expiresOn: null,
  requestedAt: new Date(REQUESTED_AT),
  stateChangedAt: new Date(REQUESTED_AT),
  ...overrides,
});

/** One relationship the monitor created before, keyed as the store keys it. */
export interface ExistingRequest {
  readonly clientOrganizationId: string | null;
  readonly email: string | null;
  readonly createdAt: Date;
  readonly open: boolean;
}

const keyed = (row: ExistingRequest, key: MonitorClientKey): boolean =>
  'email' in key
    ? row.clientOrganizationId === null && row.email?.toLowerCase() === key.email.toLowerCase()
    : row.clientOrganizationId === key.clientOrganizationId;

export class FakeMonitorRequestStore implements MonitorRequestStore {
  locked = false;
  pending: { clientOrganizationId: string; clientName: string }[] = [];
  waiting: { email: string; clientName: string; nameKey: string }[] = [];

  constructor(
    public existing: ExistingRequest[] = [],
    public sentToday = 0,
  ) {}

  lockMonitor(): Promise<void> {
    this.locked = true;
    return Promise.resolve();
  }

  hasOpen(input: MonitorClientKey): Promise<boolean> {
    return Promise.resolve(this.existing.some((row) => row.open && keyed(row, input)));
  }

  lastRequestedAt(input: MonitorClientKey): Promise<Date | null> {
    const times = this.existing.filter((row) => keyed(row, input)).map((row) => row.createdAt.getTime());
    return Promise.resolve(times.length === 0 ? null : new Date(Math.max(...times)));
  }

  invitationsToday(): Promise<number> {
    return Promise.resolve(this.sentToday + this.waiting.length);
  }

  createPending(input: { readonly clientOrganizationId: string; readonly clientName: string }): Promise<string | null> {
    this.pending.push({ ...input });
    return Promise.resolve(`relationship-${input.clientOrganizationId}`);
  }

  createWaiting(input: { readonly email: string; readonly clientName: string; readonly nameKey: string }): Promise<string | null> {
    this.waiting.push({ ...input });
    return Promise.resolve(`waiting-${this.waiting.length}`);
  }
}

export class FakeMonitorRequestLimits implements MonitorRequestLimits {
  constructor(
    private readonly window: number | null = 24 * 3_600_000,
    private readonly perDay: number | null = 20,
  ) {}

  windowMs(): number | null {
    return this.window;
  }

  invitationsPerDay(): number | null {
    return this.perDay;
  }
}

export class FakeMonitorInvitations implements MonitorInvitations {
  sent: MonitorClientInvited[] = [];

  invite(invitation: MonitorClientInvited): Promise<void> {
    this.sent.push(invitation);
    return Promise.resolve();
  }
}

export class FakeMonitorRelationshipStore implements MonitorRelationshipStore {
  constructor(public rows: MonitorRelationship[] = [aMonitorRelationship()]) {}

  list(): Promise<readonly MonitorRelationship[]> {
    return Promise.resolve(this.rows);
  }

  find(input: { readonly id: string }): Promise<MonitorRelationship | null> {
    return Promise.resolve(this.rows.find((row) => row.id === input.id) ?? null);
  }

  assignable(): Promise<readonly string[]> {
    return Promise.resolve(
      this.rows.flatMap((row) =>
        row.clientOrganizationId !== null &&
        (row.state === RELATIONSHIP_STATE.PENDING || row.state === RELATIONSHIP_STATE.ACTIVE)
          ? [row.clientOrganizationId]
          : [],
      ),
    );
  }

  settle(input: {
    readonly id: string;
    readonly from: readonly RelationshipState[];
    readonly to: RelationshipState;
  }): Promise<MonitorRelationship | null> {
    const index = this.rows.findIndex((row) => row.id === input.id && input.from.includes(row.state));
    if (index < 0) return Promise.resolve(null);
    this.rows[index] = { ...this.rows[index], state: input.to };
    return Promise.resolve(this.rows[index]);
  }
}

export class FakeOfficerLimitStore implements OfficerLimitStore {
  constructor(
    private readonly roles: Readonly<Record<string, MembershipRole>> = {},
    public limits: Map<string, readonly string[]> = new Map(),
  ) {}

  memberRole(input: { readonly accountId: string }): Promise<MembershipRole | null> {
    return Promise.resolve(this.roles[input.accountId] ?? null);
  }

  limitOf(input: { readonly accountId: string }): Promise<readonly string[] | null> {
    return Promise.resolve(this.limits.get(input.accountId) ?? null);
  }

  all(): Promise<readonly OfficerLimit[]> {
    return Promise.resolve(
      [...this.limits].map(([accountId, clientOrganizationIds]) => ({ accountId, clientOrganizationIds })),
    );
  }

  replace(input: { readonly accountId: string; readonly clientOrganizationIds: readonly string[] | null }): Promise<void> {
    if (input.clientOrganizationIds === null) this.limits.delete(input.accountId);
    else this.limits.set(input.accountId, input.clientOrganizationIds);
    return Promise.resolve();
  }
}

/** A monitoring relationship as its client reads it — pending, from `MONITOR_ID` to `CLIENT_ID`, unless overridden. */
export const aMonitoringAccess = (overrides: Partial<MonitoringAccess> = {}): MonitoringAccess => ({
  id: '00000000-0000-0000-0000-0000000000e1',
  monitorOrganizationId: MONITOR_ID,
  clientOrganizationId: CLIENT_ID,
  state: RELATIONSHIP_STATE.PENDING,
  expiresOn: null,
  requestedBy: '00000000-0000-0000-0000-0000000000a9',
  declineReason: null,
  requestedAt: new Date(REQUESTED_AT),
  stateChangedAt: new Date(REQUESTED_AT),
  ...overrides,
});

/**
 * `MONITORING_ACCESS_STORE` over rows in memory: `settle` moves a row only from a state it names, as the conditional
 * update does, and records what each grant wrote, so a spec asserts the client's name and the empty scope's absence of
 * entities alike.
 */
export class FakeMonitoringAccessStore implements MonitoringAccessStore {
  readonly grants: { id: string; expiresOn: LegalDate | null; clientName: string }[] = [];

  constructor(public rows: MonitoringAccess[] = [aMonitoringAccess()]) {}

  listClient(): Promise<readonly MonitoringAccess[]> {
    return Promise.resolve(this.rows.filter((row) => row.clientOrganizationId === CLIENT_ID));
  }

  find(input: { readonly id: string }): Promise<MonitoringAccess | null> {
    return Promise.resolve(this.rows.find((row) => row.id === input.id) ?? null);
  }

  settle(input: Parameters<MonitoringAccessStore['settle']>[0]): Promise<MonitoringAccess | null> {
    const index = this.rows.findIndex((row) => row.id === input.id && input.from.includes(row.state));
    if (index < 0) return Promise.resolve(null);
    const settled: MonitoringAccess = {
      ...this.rows[index],
      state: input.to,
      ...(input.grant === undefined ? {} : { expiresOn: input.grant.expiresOn }),
      ...(input.declineReason === undefined ? {} : { declineReason: input.declineReason }),
    };
    if (input.grant !== undefined) this.grants.push({ id: input.id, ...input.grant });
    this.rows[index] = settled;
    return Promise.resolve(settled);
  }
}

/**
 * `FIRM_WORK` and `MONITOR_READS` together: each monitor's side keyed by organization, the monitors entered recorded in
 * order, and the read answering only the entered monitor's, with the openers only where asked for.
 */
export class FakeMonitorWorld {
  readonly entered: string[] = [];
  readonly asked: { monitor: string; clientOrganizationId: string; withOpeners: boolean }[] = [];
  private bound: string | null = null;

  constructor(public readonly sides: Record<string, MonitorSide> = {}) {}

  readonly work: FirmWork = {
    inFirm: async <T>(scope: { readonly organizationId: string }, work: () => Promise<T>): Promise<T> => {
      this.entered.push(scope.organizationId);
      this.bound = scope.organizationId;
      try {
        return await work();
      } finally {
        this.bound = null;
      }
    },
  };

  readonly reads: MonitorReads = {
    monitorSide: (input) => {
      if (this.bound === null) throw new Error('a monitor read outside inFirm — no monitor is bound');
      this.asked.push({ monitor: this.bound, clientOrganizationId: input.clientOrganizationId, withOpeners: input.withOpeners });
      const side = this.sides[this.bound];
      if (side === undefined) throw new Error(`no monitor ${this.bound}`);
      return Promise.resolve(input.withOpeners ? side : { ...side, openers: [] });
    },
  };
}
