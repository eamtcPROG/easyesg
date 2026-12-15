import type { PlatformStatus } from '@api/modules/platform/support/domain/platform-status';
import type { PlatformStatusPublication, StoredPlatformStatus } from '../models/platform-status.model';

export const PLATFORM_STATUS_STORE = Symbol('PLATFORM_STATUS_STORE');

export interface PlatformStatusPublicationRequest {
  readonly status: PlatformStatus;
  /** The revision the change was made against; any other in force refuses it with `PlatformStatusChangedError`. */
  readonly expectedRevision: number;
  /** The operator publishing — the version's `created_by`, which A-24's attribution line names. */
  readonly operatorId: string;
}

/**
 * A-24's store (task 233): what is in force in the `platform_status` slot and the publication. **Read from the store's
 * tables, not its cache**, for A-21's reason: who published the version in force, and what is in force *now*.
 */
export interface PlatformStatusStore {
  read(): Promise<StoredPlatformStatus>;

  publish(request: PlatformStatusPublicationRequest): Promise<PlatformStatusPublication>;
}
