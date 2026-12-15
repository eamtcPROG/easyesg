import type { Clock } from '@api/contracts/clock.port';
import {
  PLATFORM_STATUS_FAULT,
  type PlatformStatus,
  platformStatusesAreEqual,
  platformStatusFault,
  trimmedMessages,
} from '@api/modules/platform/support/domain/platform-status';
import { PlatformStatusInvalidError, PlatformStatusUnchangedError } from '../errors/platform-status.errors';
import type { PlatformStatusStore } from '../interfaces/platform-status-store.interface';
import type { PlatformStatusPublication } from '../models/platform-status.model';

export interface PublishPlatformStatusCommand extends PlatformStatus {
  /** The revision the operator edited. */
  readonly revision: number;
  readonly operatorId: string;
}

/**
 * A-24's publication (task 233; §12.5.6's task-233 row (6)): the platform's status as a new revision of the
 * `platform_status` artefact — on S-32 on every replica within the store's poll, with no release.
 *
 * Refused, each for a reason an operator can act on: a status the card could not state — judged by the function the
 * store's own publication rule reads, so the console and the seed cannot disagree — or a window already over, which only
 * this use case can judge, holding the clock (row (4)); a publication identical to what is in force, which the audit log
 * would otherwise record as a change; and a revision no longer in force, which the store refuses so a colleague's
 * publication is never silently overwritten (A-21's shape).
 */
export class PublishPlatformStatus {
  constructor(
    private readonly store: PlatformStatusStore,
    private readonly now: Clock,
  ) {}

  async execute(command: PublishPlatformStatusCommand): Promise<PlatformStatusPublication> {
    const status: PlatformStatus = {
      state: command.state,
      messages: trimmedMessages(command.messages),
      maintenance: command.maintenance,
    };
    const fault = platformStatusFault(status);
    if (fault !== null) throw new PlatformStatusInvalidError(fault);
    if (status.maintenance !== null && status.maintenance.endsAt.getTime() <= this.now().getTime()) {
      throw new PlatformStatusInvalidError(PLATFORM_STATUS_FAULT.MAINTENANCE_OVER);
    }

    const current = await this.store.read();
    if (current.status !== null && platformStatusesAreEqual({ a: current.status, b: status })) {
      throw new PlatformStatusUnchangedError();
    }

    return this.store.publish({ status, expectedRevision: command.revision, operatorId: command.operatorId });
  }
}
