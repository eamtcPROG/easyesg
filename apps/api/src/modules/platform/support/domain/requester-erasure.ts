import { orderedCategories, PERSONAL_DATA_CATEGORY } from '../models/data-subject-request.model';
import type { ErasurePlan, RequesterHoldings } from '../models/requester-erasure.model';

const { PROFILE, MEMBERSHIPS, SESSIONS, PREFERENCES, NOTIFICATIONS, CONSENTS } = PERSONAL_DATA_CATEGORY;

/**
 * What goes with an account (182/125's five), and the legal documents it accepted, whose period is the account's life
 * (`architecture.md` §12.5.7). All six, always: each is what an account has, so none is left holding the person.
 */
const ACCOUNT_DATA = [PROFILE, MEMBERSHIPS, SESSIONS, PREFERENCES, NOTIFICATIONS, CONSENTS];

/**
 * What erasing a requester does, from what is held about them (task 197; `architecture.md` §12.5.6's task-197 row). Shown
 * before it is confirmed and written to the record after, so the two cannot differ.
 *
 * **With no account, only what names the address goes** (row (3)), and the plan says which: an invitation is a membership
 * that never began, and a mail sent to the address is a notification. Nothing found is a plan that erases nothing, which
 * the record can still say — the request was answered.
 *
 * **Held back where somebody else would lose their settings** (row (1)): the person is the only administrator and not the
 * only member. `identity.erase_requester` judges the same again under its own transaction; this is what the operator is
 * told first, by name.
 */
export const erasurePlan = (holdings: RequesterHoldings): ErasurePlan => ({
  erases: orderedCategories(
    holdings.hasAccount
      ? ACCOUNT_DATA
      : [...(holdings.invited ? [MEMBERSHIPS] : []), ...(holdings.notified ? [NOTIFICATIONS] : [])],
  ),
  keeps: orderedCategories([PERSONAL_DATA_CATEGORY.SUPPORT_REQUESTS, ...holdings.kept]),
  heldBackBy: holdings.organizations
    .filter((organization) => organization.administered && organization.hasOtherMembers && !organization.hasOtherAdministrators)
    .map(({ name }) => name),
  leavesEmpty: holdings.organizations.filter(({ hasOtherMembers }) => !hasOtherMembers).map(({ name }) => name),
});
