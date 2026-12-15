import type { Clock } from '@api/contracts/clock.port';
import { SUPPORT_ACCESS_WITH_REQUEST_MS } from '@api/contracts/support-access-grants.port';
import { supportAccessRequestOf } from '../domain/support-access-request';
import type { SupportAccessLogReader } from '../interfaces/support-access-log-reader.interface';
import { SUPPORT_ACCESS_STATE, type SupportAccessLogEntry } from '../models/support-access-request.model';

/**
 * A-07's *Granted with a request* (task 238; `architecture.md` §12.5.6's task-238 row (3)): the grants Organization
 * Administrators gave with a support request that are running now, across every organization, newest first — **any
 * support operator's to open**, since such a grant is support's rather than one person's (row (1)). Read as A-07's log
 * is, through `esg_admin_ro` with the acquisition logged first.
 */
export class ListGrantsWithRequests {
  constructor(
    private readonly reader: SupportAccessLogReader,
    private readonly now: Clock,
  ) {}

  async execute(query: { readonly operatorId: string }): Promise<readonly SupportAccessLogEntry[]> {
    const now = this.now();
    const rows = await this.reader.grantsWithRequests({
      requesterId: query.operatorId,
      since: new Date(now.getTime() - SUPPORT_ACCESS_WITH_REQUEST_MS),
    });
    return rows.requests
      .map((request) => ({
        ...supportAccessRequestOf({ request, decisions: rows.decisions, now }),
        organizationName: request.organizationName,
        accesses: rows.accesses.filter((access) => access.requestId === request.id),
      }))
      .filter((entry) => entry.state === SUPPORT_ACCESS_STATE.ACTIVE);
  }
}
