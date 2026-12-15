import type { TenantWork } from '@api/contracts/tenant-work.port';
import type { EpochMicros } from '@api/contracts/types/time';
import { sharedReportOf } from '../domain/shared-copy';
import type { SharedCopyDirectory } from '../interfaces/shared-copy-directory.interface';
import type { SharedCopyMetrics } from '../interfaces/shared-copy-metrics.interface';
import type { SharedCopySource } from '../interfaces/shared-copy-source.interface';
import type { SharedCopyStore } from '../interfaces/shared-copy-store.interface';
import type { HeldCopy, SharedFigure, SharedReport, SharedReportSource, SharedRequest } from '../models/shared-copy.model';

/**
 * In-memory doubles for the shared-figures copy's use-case specs (task 249) — no database. **Every double asks which
 * organization is bound and refuses a read or write with the wrong one**, which is D-18 in a spec's terms: the monitor's
 * store only while the monitor is bound, a client's report only while that client is. That the policies say the same
 * below the code is `tenant-isolation.e2e-spec.ts`'s and `monitor-shared-copy.e2e-spec.ts`'s.
 */

export const COPY_MONITOR = '00000000-0000-0000-0000-0000000000b1';
export const COPY_CLIENT = '00000000-0000-0000-0000-00000000c001';
export const OTHER_CLIENT = '00000000-0000-0000-0000-00000000c002';

/** `TENANT_WORK` as a stack: a unit opened inside another binds its own organization and gives the outer one back. */
export class NestedWork implements TenantWork {
  private readonly stack: string[] = [];
  readonly units: string[] = [];

  get bound(): string | null {
    return this.stack.at(-1) ?? null;
  }

  async inOrganization<T>(scope: { readonly organizationId: string }, work: () => Promise<T>): Promise<T> {
    this.units.push(scope.organizationId);
    this.stack.push(scope.organizationId);
    try {
      return await work();
    } finally {
      this.stack.pop();
    }
  }

  /** `null` for a read that must run bound to nobody. */
  expectBound(organizationId: string | null, what: string): void {
    if (this.bound !== organizationId) {
      throw new Error(`${what} with ${this.bound ?? 'nothing'} bound, not ${organizationId ?? 'nothing'}`);
    }
  }
}

export const aSharedRequest = (overrides: Partial<SharedRequest> = {}): SharedRequest => ({
  requestId: 'request-1',
  relationshipId: 'relationship-1',
  clientOrganizationId: COPY_CLIENT,
  reportId: 'report-1',
  ...overrides,
});

export const ENERGY: SharedFigure = { elementKey: 'EnergyConsumption', dimensionKey: '', ordinal: 0, value: '120.5', unitCode: 'MWh' };
export const HEADCOUNT: SharedFigure = { elementKey: 'NumberOfEmployees', dimensionKey: '', ordinal: 0, value: '14', unitCode: null };

export const aSource = (overrides: Partial<SharedReportSource> = {}): SharedReportSource => ({
  filedOn: null,
  counts: { resolved: 1, reasoned: 0, outstanding: 1 },
  figures: [ENERGY],
  ...overrides,
});

/** The monitor's copy and its requests, readable and writable only while the monitor is bound. */
export class FakeCopyStore implements SharedCopyStore {
  /** The requests shared now, as the database's policy and join would find them. */
  sharedNow: SharedRequest[] = [];
  readonly copies = new Map<string, HeldCopy & { readonly relationshipId: string }>();
  holds: string[] = [];

  constructor(private readonly work: NestedWork) {}

  private bound(what: string): void {
    this.work.expectBound(COPY_MONITOR, what);
  }

  hold(input: { readonly relationshipId: string }): Promise<void> {
    this.bound('hold');
    this.holds.push(input.relationshipId);
    return Promise.resolve();
  }

  shared(input: { readonly relationshipId: string }): Promise<readonly SharedRequest[]> {
    this.bound('shared');
    return Promise.resolve(this.sharedNow.filter((request) => request.relationshipId === input.relationshipId));
  }

  everyShared(): Promise<readonly SharedRequest[]> {
    this.bound('everyShared');
    return Promise.resolve(this.sharedNow);
  }

  everyHeld(): Promise<readonly { readonly requestId: string; readonly relationshipId: string }[]> {
    this.bound('everyHeld');
    return Promise.resolve([...this.copies].map(([requestId, copy]) => ({ requestId, relationshipId: copy.relationshipId })));
  }

  held(input: { readonly requestId: string }): Promise<HeldCopy | null> {
    this.bound('held');
    return Promise.resolve(this.copies.get(input.requestId) ?? null);
  }

  removeExcept(input: { readonly relationshipId: string; readonly keep: readonly string[] }): Promise<number> {
    this.bound('removeExcept');
    let removed = 0;
    for (const [requestId, copy] of this.copies) {
      if (copy.relationshipId === input.relationshipId && !input.keep.includes(requestId)) {
        this.copies.delete(requestId);
        removed += 1;
      }
    }
    return Promise.resolve(removed);
  }

  write(input: { readonly request: SharedRequest; readonly report: SharedReport; readonly figures: readonly SharedFigure[] }): Promise<void> {
    this.bound('write');
    this.copies.set(input.request.requestId, {
      relationshipId: input.request.relationshipId,
      reportId: input.request.reportId,
      report: input.report,
      figures: input.figures,
    });
    return Promise.resolve();
  }

  /** Puts a copy in place as an earlier job would have written it. */
  seed(request: SharedRequest, from: SharedReportSource): void {
    this.copies.set(request.requestId, {
      relationshipId: request.relationshipId,
      reportId: request.reportId,
      report: sharedReportOf(from),
      figures: from.figures,
    });
  }
}

/** Each client's reports, readable only while that client is bound. */
export class FakeCopySource implements SharedCopySource {
  readonly reports = new Map<string, { readonly clientOrganizationId: string; readonly source: SharedReportSource }>();

  constructor(private readonly work: NestedWork) {}

  read(input: { readonly reportId: string }): Promise<SharedReportSource | null> {
    const report = this.reports.get(input.reportId);
    if (report === undefined) return Promise.resolve(null);
    this.work.expectBound(report.clientOrganizationId, `read of ${input.reportId}`);
    return Promise.resolve(report.source);
  }
}

export class FakeCopyDirectory implements SharedCopyDirectory {
  monitorIds: string[] = [COPY_MONITOR];
  /** Relationships with a change made at or after the moment given. */
  readonly changedAt = new Map<string, Date>();
  readonly asked: { readonly relationshipId: string; readonly since: Date }[] = [];

  constructor(private readonly work: NestedWork) {}

  monitors(): Promise<readonly string[]> {
    this.work.expectBound(null, 'the monitors’ read');
    return Promise.resolve(this.monitorIds);
  }

  staleSince(input: { readonly relationshipId: string; readonly since: Date }): Promise<boolean> {
    this.asked.push(input);
    const at = this.changedAt.get(input.relationshipId);
    return Promise.resolve(at !== undefined && at.getTime() >= input.since.getTime());
  }
}

export class RecordingCopyMetrics implements SharedCopyMetrics {
  readonly copies: EpochMicros[] = [];
  readonly nights: number[] = [];

  copied(input: { readonly staleSinceMicros: EpochMicros }): void {
    this.copies.push(input.staleSinceMicros);
  }

  checked(input: { readonly disagreeing: number }): void {
    this.nights.push(input.disagreeing);
  }
}
