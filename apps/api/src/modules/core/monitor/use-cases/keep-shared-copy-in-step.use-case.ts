import type { EpochMicros } from '@api/contracts/types/time';
import type { TenantWork } from '@api/contracts/tenant-work.port';
import { sharedReportOf } from '../domain/shared-copy';
import type { SharedCopyMetrics } from '../interfaces/shared-copy-metrics.interface';
import type { SharedCopySource } from '../interfaces/shared-copy-source.interface';
import type { SharedCopyStore } from '../interfaces/shared-copy-store.interface';
import type { SharedReportSource, SharedRequest } from '../models/shared-copy.model';

/** What one job did to a relationship's copy. */
export interface CopyInStep {
  /** Requests whose copy was written from its source. */
  readonly written: number;
  /** Requests whose copy was removed, no longer shared. */
  readonly removed: number;
}

/**
 * UC-234 steps 1 … 4 — a monitoring relationship's copy brought in step with what its client shares now (task 249.1,
 * 249.2; FR-229; D-18; the task-249 row (2)).
 *
 * **One answer for every trigger, from the state rather than the event**: a save, a run, a filed mark, a naming, a
 * withdrawal, a grant and a revocation all arrive as *this relationship may be stale*, and the copy becomes what the
 * relationship shares now — every shared request's report copied whole, and nothing else kept. So a revocation removes,
 * a naming fills, a save rewrites, and a job delivered twice or out of order writes the same copy (AD-6).
 *
 * **Each side read in its own unit** (D-18): the monitor's requests and copy bound to the monitor, each report bound to
 * its client — no statement reads both. The client's reads run inside the monitor's unit, after `hold`, so a second job
 * for the relationship waits and then reads the source as the first left it written.
 *
 * A request whose report the client can no longer read is not shared, and its copy goes: consent is the source's.
 */
export class KeepSharedCopyInStep {
  constructor(
    private readonly work: TenantWork,
    private readonly store: SharedCopyStore,
    private readonly source: SharedCopySource,
    private readonly metrics: SharedCopyMetrics,
  ) {}

  async execute(input: {
    readonly monitorOrganizationId: string;
    readonly relationshipId: string;
    /** When the change that made the copy stale was made — the outbox row's time, for NFR-111's reading. */
    readonly staleSinceMicros: EpochMicros;
  }): Promise<CopyInStep> {
    const step = await this.work.inOrganization({ organizationId: input.monitorOrganizationId }, async () => {
      await this.store.hold({ relationshipId: input.relationshipId });
      const copies: { readonly request: SharedRequest; readonly source: SharedReportSource }[] = [];
      for (const request of await this.store.shared({ relationshipId: input.relationshipId })) {
        const source = await this.work.inOrganization({ organizationId: request.clientOrganizationId }, () =>
          this.source.read({ reportId: request.reportId }),
        );
        if (source !== null) copies.push({ request, source });
      }
      const removed = await this.store.removeExcept({
        relationshipId: input.relationshipId,
        keep: copies.map(({ request }) => request.requestId),
      });
      for (const { request, source } of copies) {
        await this.store.write({ request, report: sharedReportOf(source), figures: source.figures });
      }
      return { written: copies.length, removed };
    });
    // After the monitor's unit committed: the copy is in step from here, which is what NFR-111 measures.
    this.metrics.copied({ staleSinceMicros: input.staleSinceMicros });
    return step;
  }
}
