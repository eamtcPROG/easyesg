import { hasExpired } from '../domain/relationship-expiry';
import type { RelationshipExpiryDirectory } from '../interfaces/relationship-expiry-directory.interface';

/**
 * UC-210 — the system ends every relationship past its last day, with no human act (FR-203; task 116.3). **A scheduled
 * job over the outbox, not a check on read**: an expiry nobody evaluates did not happen, so the roster and the access
 * view read `expired` from the row. The entry check does not wait for it — it reads the date itself (182/142).
 *
 * `asOf` is the moment the night's slot opened, so a retry hours later expires what that night's run would have, and
 * nothing a later day's would.
 */
export class ExpireRelationships {
  constructor(private readonly directory: RelationshipExpiryDirectory) {}

  async execute(input: { readonly asOf: Date }): Promise<number> {
    const due = (await this.directory.activeWithExpiry()).filter((relationship) =>
      hasExpired({ expiresOn: relationship.expiresOn, now: input.asOf }),
    );
    if (due.length === 0) return 0;
    return this.directory.expire(due.map((relationship) => relationship.id));
  }
}
