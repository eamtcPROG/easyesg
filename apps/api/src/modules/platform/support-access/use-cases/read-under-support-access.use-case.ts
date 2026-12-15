import type { Clock } from '@api/contracts/clock.port';
import { supportAccessPermitsOperator, supportAccessRequestOf } from '../domain/support-access-request';
import { SupportAccessRequiredError } from '../errors/support-access.errors';
import type { GrantedReads } from '../interfaces/granted-reads.interface';
import type { SupportAccessReadPurpose } from '../models/support-access-log.model';

export interface ReadUnderSupportAccessCommand<T> {
  readonly operatorId: string;
  readonly organizationId: string;
  readonly requestId: string;
  readonly purpose: SupportAccessReadPurpose;
  /** What within that kind of read is opened — a report, or a report and its module. */
  readonly subject: string | null;
  /** The report the read opens; `null` for the report list, which the grant's scope narrows instead. */
  readonly reportId: string | null;
  /**
   * The read itself — the organization's own report read models, run inside the grant's binding. It is told the one
   * report the grant opens, or `null` for every report (task 238), so the list shows nothing the grant does not.
   */
  readonly read: (scope: { readonly reportId: string | null }) => Promise<T>;
}

/**
 * A read of an organization's report data under a support-access grant (task 67.9; FR-77, FR-78, FR-79).
 *
 * **The only path by which a Platform Administrator reaches tenant report data** (D-5), and it holds three
 * things in order:
 *
 * 1. **The grant permits it**: the request is active and it is this operator's — a grant is given to the
 *    person who asked, not to the platform — or it was given with a support request, which is support's and opens
 *    the one report it names (task 238; §12.5.6's task-238 row (1), (7)). Anything else is one refusal.
 * 2. **The read is logged before it runs**, and a failed log write refuses it — FR-79's *what was accessed*
 *    is the condition of the access, not a note made after.
 * 3. **The read runs bound to that one organization, read-only**, so the policies that scope a member's read
 *    scope this one, and nothing under a grant can write.
 */
export class ReadUnderSupportAccess {
  constructor(
    private readonly reads: GrantedReads,
    private readonly now: Clock,
  ) {}

  execute<T>(command: ReadUnderSupportAccessCommand<T>): Promise<T> {
    return this.reads.within({ organizationId: command.organizationId }, async (session) => {
      const history = await session.request({ requestId: command.requestId });
      const record = history?.requests[0];
      if (history === null || record === undefined) throw new SupportAccessRequiredError();

      const at = this.now();
      const request = supportAccessRequestOf({ request: record, decisions: history.decisions, now: at });
      if (!supportAccessPermitsOperator({ request, operatorId: command.operatorId })) {
        throw new SupportAccessRequiredError();
      }
      const scope = request.report?.id ?? null;
      if (scope !== null && command.reportId !== null && command.reportId !== scope) {
        throw new SupportAccessRequiredError();
      }

      await session.recordAccess({
        request: record,
        operatorId: command.operatorId,
        purpose: command.purpose,
        subject: command.subject,
        at,
      });
      return command.read({ reportId: scope });
    });
  }
}
