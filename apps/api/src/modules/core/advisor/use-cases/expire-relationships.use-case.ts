import type { NotificationCadences } from '@api/contracts/notification-cadence.port';
import type { NotificationCategoryKey } from '@api/contracts/notification.port';
import { hasExpired } from '../domain/relationship-expiry';
import { dueLeadTime, expiryCategoryOf } from '../domain/relationship-notice';
import type { DueExpiringNotice, RelationshipExpiryDirectory } from '../interfaces/relationship-expiry-directory.interface';

/** What one night did: the relationships it expired and the expiring notices it announced. */
export interface ExpiryNight {
  readonly expired: number;
  readonly announcedExpiring: number;
}

/**
 * UC-210 — the system ends every relationship past its last day, with no human act (FR-203; task 116.3). **A scheduled
 * job over the outbox, not a check on read**: an expiry nobody evaluates did not happen, so the roster and the access
 * view read `expired` from the row. The entry check does not wait for it — it reads the date itself (182/142).
 *
 * Since task 121.1 it tells both sides too (UC-210 steps 1 and 2): each expiry is announced with its move, and each
 * relationship whose last day falls at one of the category's lead times — `advisor.relationship`'s `leadTimesDays`,
 * configuration (AD-4) — is announced as expiring. A category whose lead times cannot be read announces no expiring
 * notice and still expires what ran out: the move is access control, the notice is not.
 *
 * Since task 246.1 it expires a monitoring relationship past its last day too (FR-219 behaviour 5; §12.5.6's task-246
 * row (5)), told of it by FR-228's notices since task 251.1 — the expiry announced with the move, and each lead time of
 * `monitoring.relationship`'s before it (FR-219 behaviour 6; `expiryCategoryOf`).
 *
 * `asOf` is the moment the night's slot opened, so a retry hours later expires what that night's run would have, and
 * nothing a later day's would.
 */
export class ExpireRelationships {
  constructor(
    private readonly directory: RelationshipExpiryDirectory,
    private readonly cadences: NotificationCadences,
  ) {}

  async execute(input: { readonly asOf: Date }): Promise<ExpiryNight> {
    const active = await this.directory.activeWithExpiry();
    const due = active.filter((relationship) => hasExpired({ expiresOn: relationship.expiresOn, now: input.asOf }));
    const expired = due.length === 0 ? 0 : await this.directory.expire(due);

    // A category whose lead times cannot be read announces no expiring notice, as before.
    const leadTimesDays = (categoryKey: NotificationCategoryKey): readonly number[] =>
      this.cadences.leadTimesDays({ categoryKey }) ?? [];
    const expiring: DueExpiringNotice[] = [];
    for (const relationship of active) {
      if (due.includes(relationship)) continue;
      const daysRemaining = dueLeadTime({
        expiresOn: relationship.expiresOn,
        asOf: input.asOf,
        leadTimesDays: leadTimesDays(expiryCategoryOf(relationship)),
      });
      if (daysRemaining !== null) expiring.push({ relationship, daysRemaining });
    }
    const announcedExpiring = expiring.length === 0 ? 0 : await this.directory.announceExpiring(expiring);
    return { expired, announcedExpiring };
  }
}
