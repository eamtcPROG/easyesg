import type { LegalDate } from '@api/contracts/types/time';
import { ORGANIZATION_TYPE } from '@api/modules/core/organization/models/organization.model';
import type { MembershipRole } from '@api/modules/identity/membership/models/membership.model';
import type { AdvisorClientCandidate, AdvisorClientDirectory } from '../interfaces/advisor-client-directory.interface';
import type { AdvisorRelationshipStore } from '../interfaces/advisor-relationship-store.interface';
import type { AdvisorRequestStore } from '../interfaces/advisor-request-store.interface';
import type { AdvisorStaffScopeStore, StaffScope } from '../interfaces/advisor-staff-scope-store.interface';
import type {
  DueExpiringNotice,
  ExpiringRelationship,
  RelationshipExpiryDirectory,
} from '../interfaces/relationship-expiry-directory.interface';
import type { RelationshipAnnouncements, RelationshipChange } from '../interfaces/relationship-announcements.interface';
import type { ClientWork } from '@api/contracts/client-work.port';
import type { FirmWork } from '@api/contracts/firm-work.port';
import type { AccessCodeStore } from '../interfaces/access-code-store.interface';
import type { FirmReads } from '../interfaces/firm-reads.interface';
import type { FirmSide } from '../models/client-access.model';
import type { ClientReads } from '../interfaces/client-reads.interface';
import type { ClientPeriod } from '../models/board.model';
import type { NamedEntity } from '../models/roster.model';
import {
  OPEN_RELATIONSHIP_STATES,
  RELATIONSHIP_STATE,
  type AdvisorRelationship,
} from '../models/advisor-relationship.model';

/**
 * Test doubles for `core/advisor` (task 116). **They write rather than record calls**, so a spec asserts the row as it
 * then stands — and the relationship store's `settle` keeps the store's own guard, answering null where the row is no
 * longer in `from`, which is what makes a race a unit case.
 */

export const FIRM_ID = '00000000-0000-0000-0000-00000000f001';
export const CLIENT_ID = '00000000-0000-0000-0000-00000000c001';

export const aRelationship = (overrides: Partial<AdvisorRelationship> = {}): AdvisorRelationship => ({
  id: '00000000-0000-0000-0000-0000000000e1',
  firmOrganizationId: FIRM_ID,
  clientOrganizationId: CLIENT_ID,
  clientName: 'Brutăria Lina',
  state: RELATIONSHIP_STATE.PENDING,
  entityScope: [],
  expiresOn: null,
  requestedBy: null,
  declineReason: null,
  requestedAt: new Date('2026-12-01T09:00:00.000Z'),
  stateChangedAt: new Date('2026-12-01T09:00:00.000Z'),
  ...overrides,
});

export class FakeAdvisorRelationshipStore implements AdvisorRelationshipStore {
  constructor(public rows: AdvisorRelationship[] = [aRelationship()]) {}

  findRelationship(id: string): Promise<AdvisorRelationship | null> {
    return Promise.resolve(this.rows.find((row) => row.id === id) ?? null);
  }

  listFirmOpen(): Promise<readonly AdvisorRelationship[]> {
    return Promise.resolve(this.rows.filter((row) => OPEN_RELATIONSHIP_STATES.includes(row.state)));
  }

  listFirm(): Promise<readonly AdvisorRelationship[]> {
    return Promise.resolve([...this.rows]);
  }

  /** The client's rows the region may list, newest first — the store's order (task 119.2). */
  listClient(): Promise<readonly AdvisorRelationship[]> {
    const listable: readonly string[] = [RELATIONSHIP_STATE.PENDING, RELATIONSHIP_STATE.ACTIVE, RELATIONSHIP_STATE.DECLINED];
    return Promise.resolve(
      this.rows
        .filter((row) => listable.includes(row.state))
        .sort((a, b) => b.requestedAt.getTime() - a.requestedAt.getTime()),
    );
  }

  settle(input: Parameters<AdvisorRelationshipStore['settle']>[0]): Promise<AdvisorRelationship | null> {
    const index = this.rows.findIndex((row) => row.id === input.id);
    if (index < 0 || !input.from.includes(this.rows[index].state)) return Promise.resolve(null);
    const settled: AdvisorRelationship = {
      ...this.rows[index],
      state: input.to,
      ...(input.grant === undefined
        ? {}
        : {
            entityScope: input.grant.entityScope,
            expiresOn: input.grant.expiresOn,
            clientName: input.grant.clientName,
          }),
      ...(input.declineReason === undefined ? {} : { declineReason: input.declineReason }),
    };
    this.rows[index] = settled;
    return Promise.resolve(settled);
  }
}

/** The firm's request rows, by client: when each was created and whether it is open. */
export class FakeAdvisorRequestStore implements AdvisorRequestStore {
  locked = false;
  created: { clientOrganizationId: string; clientName: string }[] = [];

  constructor(
    public existing: { clientOrganizationId: string; createdAt: Date; open: boolean }[] = [],
    private readonly racedBy: ReadonlySet<string> = new Set(),
  ) {}

  lockFirm(): Promise<void> {
    this.locked = true;
    return Promise.resolve();
  }

  hasOpen(input: { readonly clientOrganizationId: string }): Promise<boolean> {
    return Promise.resolve(
      this.existing.some((row) => row.clientOrganizationId === input.clientOrganizationId && row.open),
    );
  }

  lastRequestedAt(input: { readonly clientOrganizationId: string }): Promise<Date | null> {
    const times = this.existing
      .filter((row) => row.clientOrganizationId === input.clientOrganizationId)
      .map((row) => row.createdAt.getTime());
    return Promise.resolve(times.length === 0 ? null : new Date(Math.max(...times)));
  }

  countOpen(): Promise<number> {
    return Promise.resolve(this.existing.filter((row) => row.open).length + this.created.length);
  }

  createPending(input: { readonly clientOrganizationId: string; readonly clientName: string }): Promise<string | null> {
    if (this.racedBy.has(input.clientOrganizationId)) return Promise.resolve(null);
    this.created.push({ clientOrganizationId: input.clientOrganizationId, clientName: input.clientName });
    return Promise.resolve(`relationship-${input.clientOrganizationId}`);
  }
}

export class FakeAdvisorClientDirectory implements AdvisorClientDirectory {
  asked: string[] = [];

  constructor(private readonly byEmail: Readonly<Record<string, readonly AdvisorClientCandidate[]>> = {}) {}

  administeredBy(input: { readonly email: string }): Promise<readonly AdvisorClientCandidate[]> {
    this.asked.push(input.email);
    return Promise.resolve(this.byEmail[input.email] ?? []);
  }
}

export class FakeAdvisorStaffScopeStore implements AdvisorStaffScopeStore {
  constructor(
    private readonly roles: Readonly<Record<string, MembershipRole>> = {},
    public scopes: Record<string, readonly string[]> = {},
  ) {}

  memberRole(input: { readonly accountId: string }): Promise<MembershipRole | null> {
    return Promise.resolve(this.roles[input.accountId] ?? null);
  }

  clientsOf(input: { readonly accountId: string }): Promise<readonly string[]> {
    return Promise.resolve(this.scopes[input.accountId] ?? []);
  }

  allScopes(): Promise<readonly StaffScope[]> {
    return Promise.resolve(
      Object.entries(this.scopes)
        .filter(([, clients]) => clients.length > 0)
        .map(([accountId, clientOrganizationIds]) => ({ accountId, clientOrganizationIds })),
    );
  }

  replace(input: { readonly accountId: string; readonly clientOrganizationIds: readonly string[] }): Promise<void> {
    this.scopes[input.accountId] = [...input.clientOrganizationIds];
    return Promise.resolve();
  }
}

export class FakeRelationshipExpiryDirectory implements RelationshipExpiryDirectory {
  expired: string[] = [];

  constructor(public active: ExpiringRelationship[] = []) {}

  activeWithExpiry(): Promise<readonly ExpiringRelationship[]> {
    return Promise.resolve(this.active.filter((row) => !this.expired.includes(row.id)));
  }

  /** The expiring notices announced, each once by its key, as the outbox's key would keep them. */
  readonly expiring = new Map<string, DueExpiringNotice>();

  expire(due: readonly ExpiringRelationship[]): Promise<number> {
    const moving = due.map((row) => row.id).filter((id) => !this.expired.includes(id));
    this.expired.push(...moving);
    return Promise.resolve(moving.length);
  }

  announceExpiring(due: readonly DueExpiringNotice[]): Promise<number> {
    let written = 0;
    for (const notice of due) {
      const key = `${notice.relationship.id}/${notice.relationship.expiresOn.date}/${notice.daysRemaining}`;
      if (this.expiring.has(key)) continue;
      this.expiring.set(key, notice);
      written += 1;
    }
    return Promise.resolve(written);
  }
}

/** An active relationship with a last day, as the expiry directory reads it — the firm and the client its own pair. */
export const anExpiringRelationship = (
  id: string,
  expiresOn: LegalDate,
  organizationType: string = ORGANIZATION_TYPE.ADVISOR,
): ExpiringRelationship => ({
  id,
  organizationType,
  firmOrganizationId: FIRM_ID,
  clientOrganizationId: CLIENT_ID,
  expiresOn,
});

/** Every change announced, in order — what a spec asserts an act told (task 121.1). */
export class FakeRelationshipAnnouncements implements RelationshipAnnouncements {
  readonly announced: RelationshipChange[] = [];

  announce(change: RelationshipChange): Promise<void> {
    this.announced.push(change);
    return Promise.resolve();
  }
}

/**
 * `CLIENT_WORK` and `CLIENT_READS` together (task 118): a client's entities and periods keyed by organization, the
 * work run with the scope it was asked for recorded — so a spec asserts **which clients were entered, with which
 * entities**, the board's and the roster's whole D-15 claim — and the reads answering only the entered client's rows
 * within the bound scope, as row security would. A client in `failing` throws inside its work.
 */
export class FakeClientWorld {
  readonly entered: { organizationId: string; entityScope: readonly string[] }[] = [];
  private bound: { organizationId: string; entityScope: readonly string[] } | null = null;

  constructor(
    public readonly entities: Record<string, readonly NamedEntity[]> = {},
    public readonly periods: Record<string, readonly ClientPeriod[]> = {},
    public readonly failing: ReadonlySet<string> = new Set(),
  ) {}

  readonly work: ClientWork = {
    inClient: async <T>(
      scope: { readonly organizationId: string; readonly entityScope: readonly string[] },
      work: () => Promise<T>,
    ): Promise<T> => {
      this.entered.push({ organizationId: scope.organizationId, entityScope: [...scope.entityScope] });
      if (this.failing.has(scope.organizationId)) throw new Error(`the read of ${scope.organizationId} failed`);
      this.bound = scope;
      try {
        return await work();
      } finally {
        this.bound = null;
      }
    },
  };

  readonly reads: ClientReads = {
    grantedEntities: () => {
      const bound = this.boundScope();
      return Promise.resolve((this.entities[bound.organizationId] ?? []).filter((e) => bound.entityScope.includes(e.id)));
    },
    openPeriods: () => {
      const bound = this.boundScope();
      return Promise.resolve(
        (this.periods[bound.organizationId] ?? []).filter((p) => bound.entityScope.includes(p.entityId)),
      );
    },
  };

  private boundScope(): { organizationId: string; entityScope: readonly string[] } {
    if (this.bound === null) throw new Error('a client read outside inClient — no client is bound');
    return this.bound;
  }
}

/**
 * `ACCESS_CODE_STORE` (task 119.5): codes by hash, one per organization, as the table's primary key keeps them — and
 * the bearer delete's own guard, answering null for a code that has ended, against the clock given.
 */
export class FakeAccessCodeStore implements AccessCodeStore {
  readonly codes = new Map<string, { organizationId: string; organizationName: string; expiresAt: Date }>();

  constructor(
    /** The organization the request is bound to — whose code `replace` writes. */
    private readonly boundOrganizationId: string = CLIENT_ID,
    private readonly now: () => Date = () => new Date(),
  ) {}

  replace(input: { readonly codeHash: string; readonly organizationName: string; readonly expiresAt: Date }): Promise<void> {
    for (const [hash, code] of this.codes) if (code.organizationId === this.boundOrganizationId) this.codes.delete(hash);
    this.codes.set(input.codeHash, {
      organizationId: this.boundOrganizationId,
      organizationName: input.organizationName,
      expiresAt: input.expiresAt,
    });
    return Promise.resolve();
  }

  spend(input: { readonly codeHash: string }): Promise<{ organizationId: string; organizationName: string } | null> {
    const code = this.codes.get(input.codeHash);
    if (code === undefined || code.expiresAt.getTime() <= this.now().getTime()) return Promise.resolve(null);
    this.codes.delete(input.codeHash);
    return Promise.resolve({ organizationId: code.organizationId, organizationName: code.organizationName });
  }
}

/**
 * `FIRM_WORK` and `FIRM_READS` together (task 119.2): each firm's side keyed by organization, the firms entered
 * recorded in order — so a spec asserts **which firms were read** — and the read answering only the entered firm's,
 * with the enterers only where asked for, as the repository's query would.
 */
export class FakeFirmWorld {
  readonly entered: string[] = [];
  readonly asked: { firm: string; clientOrganizationId: string; requestedBy: string | null; withEnterers: boolean }[] = [];
  private bound: string | null = null;

  constructor(public readonly sides: Record<string, FirmSide> = {}) {}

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

  readonly reads: FirmReads = {
    firmSide: (input) => {
      if (this.bound === null) throw new Error('a firm read outside inFirm — no firm is bound');
      this.asked.push({ firm: this.bound, ...input });
      const side = this.sides[this.bound];
      if (side === undefined) throw new Error(`no firm ${this.bound}`);
      return Promise.resolve(input.withEnterers ? side : { ...side, enterers: [] });
    },
  };
}
