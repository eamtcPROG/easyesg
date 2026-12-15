import type { PlatformStatusStore } from '../interfaces/platform-status-store.interface';
import type { StoredPlatformStatus } from '../models/platform-status.model';

/**
 * A-24's reading (task 233; §12.5.6's task-233 row (6)): the platform's status in force, the revision a change is made
 * against, and who last changed it. **Answered when nothing readable is in force**, with no status and its revision, so
 * the operator can publish one — that is what the screen is for.
 */
export class ReadPlatformStatus {
  constructor(private readonly store: PlatformStatusStore) {}

  execute(): Promise<StoredPlatformStatus> {
    return this.store.read();
  }
}
