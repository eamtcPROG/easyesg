import { SupportRequestNotFoundError, SupportRequestStatusUnchangedError } from '../errors/support.errors';
import { MARK_OUTCOME, type SupportRequestStore } from '../interfaces/support-request-store.interface';
import type { SupportRequestStatus } from '../models/support-request-status.model';

export interface MarkSupportRequestCommand {
  readonly id: string;
  readonly status: SupportRequestStatus;
}

/**
 * An operator's mark on A-22 (task 239; `architecture.md` §12.5.6's task-239 row (1)): any status from either of the
 * others. A request no longer on record is 404 and a mark to the status it has 409, neither writing anything — so the
 * audit row the controller's interceptor writes is only ever for a change.
 */
export class MarkSupportRequest {
  constructor(private readonly store: Pick<SupportRequestStore, 'mark'>) {}

  async execute(command: MarkSupportRequestCommand): Promise<void> {
    const outcome = await this.store.mark(command);
    if (outcome === MARK_OUTCOME.UNKNOWN) throw new SupportRequestNotFoundError();
    if (outcome === MARK_OUTCOME.UNCHANGED) throw new SupportRequestStatusUnchangedError();
  }
}
