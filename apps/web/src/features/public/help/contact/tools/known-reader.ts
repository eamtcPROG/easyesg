import type { MembershipRole } from '@easyesg/contracts';

/**
 * What S-34 shows a signed-in reader instead of asking (tasks 77, 236; UX-109's Redundant Entry; `architecture.md`
 * §12.5.6's task-77 row (3), (10) and task-236 row (2)) — the account's name and address, the active organization's name
 * and the role held in it, which travel with the request, and the account's id, which keys the draft's slot (row (4)).
 * **Read by the route, never here**: nothing under `features/public` reads a session (§5.1b as amended), so the form is
 * handed this, or `null` for a visitor.
 */
export interface KnownReader {
  readonly accountId: string;
  readonly name: string;
  readonly email: string;
  readonly organizationName: string | null;
  /** The role in the active organization, or `null` where none is bound. */
  readonly role: MembershipRole | null;
}
