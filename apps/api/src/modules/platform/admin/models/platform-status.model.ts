import type { PlatformStatus } from '@api/modules/platform/support/domain/platform-status';

/**
 * A-24's reading of the platform's status (task 233; §12.5.6's task-233 row (6)): the status as the slot the console
 * publishes into holds it, the revision a change is made against, and who put it there.
 */
export interface StoredPlatformStatus {
  /** The status in force — `null` where nothing readable is, which A-24 shows as a form to fill. */
  readonly status: PlatformStatus | null;
  /** 0 where nothing has ever been published. */
  readonly revision: number;
  /** The operator who published it — null for the seed, which no operator published. */
  readonly changedByEmail: string | null;
  readonly changedAt: Date | null;
}

/** A configuration version just put in force — its id is what the system audit log names. */
export interface PlatformStatusPublication {
  readonly id: string;
  readonly revision: number;
}
