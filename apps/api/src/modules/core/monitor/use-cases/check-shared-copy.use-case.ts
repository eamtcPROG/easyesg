import type { Clock } from '@api/contracts/clock.port';
import type { TenantWork } from '@api/contracts/tenant-work.port';
import { SHARED_COPY_IN_FLIGHT_MS } from '../constants/monitor.constants';
import { copyAgrees } from '../domain/shared-copy';
import type { SharedCopyDirectory } from '../interfaces/shared-copy-directory.interface';
import type { SharedCopyMetrics } from '../interfaces/shared-copy-metrics.interface';
import type { SharedCopySource } from '../interfaces/shared-copy-source.interface';
import type { SharedCopyStore } from '../interfaces/shared-copy-store.interface';
import type { SharedRequest } from '../models/shared-copy.model';

/** What one night found. */
export interface CopyCheck {
  /** Requests compared — every one a monitor's copy holds or its relationships share. */
  readonly checked: number;
  /** Of those, the ones whose copy disagrees with its source and is not on its way. */
  readonly disagreeing: number;
}

/**
 * UC-234 step 5 — the night's comparison of each monitor's copy with its clients' reports, **reported and never
 * repaired** (task 249.3; FR-229 behaviour 5, on task 64's pattern): what it finds is an operational metric, and the copy
 * is left as it is, so a defect in the worker shows rather than being covered over each night.
 *
 * **Every request either side names is compared**: one shared now and one the copy holds, so a copy that outlived its
 * consent counts as surely as a report never copied. Each monitor is bound in turn, and each report read bound to its
 * client (D-18).
 *
 * **A copy behind its source because a change was made within the last minute is on its way, not in disagreement**
 * (NFR-111, §4.18): the question is asked after a comparison fails, at that moment, so a save landing between the two
 * reads is not counted.
 */
export class CheckSharedCopy {
  constructor(
    private readonly work: TenantWork,
    private readonly directory: SharedCopyDirectory,
    private readonly store: SharedCopyStore,
    private readonly source: SharedCopySource,
    private readonly metrics: SharedCopyMetrics,
    private readonly now: Clock,
  ) {}

  async execute(): Promise<CopyCheck> {
    let checked = 0;
    let disagreeing = 0;
    for (const monitorOrganizationId of await this.directory.monitors()) {
      const night = await this.work.inOrganization({ organizationId: monitorOrganizationId }, () => this.checkBound());
      checked += night.checked;
      disagreeing += night.disagreeing;
    }
    this.metrics.checked({ disagreeing });
    return { checked, disagreeing };
  }

  /** One monitor, bound. */
  private async checkBound(): Promise<CopyCheck> {
    const shared = new Map((await this.store.everyShared()).map((request) => [request.requestId, request]));
    const relationshipOf = new Map(
      [...shared.values(), ...(await this.store.everyHeld())].map((request) => [request.requestId, request.relationshipId]),
    );
    let disagreeing = 0;
    for (const [requestId, relationshipId] of relationshipOf) {
      if (await this.agrees({ requestId, request: shared.get(requestId) })) continue;
      const since = new Date(this.now().getTime() - SHARED_COPY_IN_FLIGHT_MS);
      if (await this.directory.staleSince({ relationshipId, since })) continue;
      disagreeing += 1;
    }
    return { checked: relationshipOf.size, disagreeing };
  }

  private async agrees(input: { readonly requestId: string; readonly request: SharedRequest | undefined }): Promise<boolean> {
    const held = await this.store.held({ requestId: input.requestId });
    const { request } = input;
    if (request === undefined) return held === null;
    // A copy of another report than the one named now is not this report's copy.
    if (held !== null && held.reportId !== request.reportId) return false;
    const source = await this.work.inOrganization({ organizationId: request.clientOrganizationId }, () =>
      this.source.read({ reportId: request.reportId }),
    );
    return copyAgrees({ held, source });
  }
}
