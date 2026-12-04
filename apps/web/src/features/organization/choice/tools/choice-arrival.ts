import {
  ADVISOR_ACCESS_STANDING,
  ORGANIZATION_TYPE,
  administersOrganization,
  type AccountMembership,
  type AdvisorAccessStanding,
} from '@easyesg/contracts';
import { POST_SIGN_IN } from '@/features/identity/shared/tools/post-sign-in';
import type { AdvisorRefusal, RefusalSearch } from '@/lib/advisor-refusal';
import { ROUTES } from '@/lib/routes';

/** S-37's address: the way on after a choice (task 83.3), and why a firm's person was taken out of a client (task 267). */
export type ChoiceSearch = RefusalSearch & { readonly return?: string | readonly string[] };

/**
 * Whether S-37 answers this request, given where §4.3's branch would send the reader (`design_spec.md` S-37).
 *
 * **The branch's own answer**, several organizations and none chosen — and since task 267 **a refusal over an
 * organization's home**: a firm's person taken out of a client is owed the reason here even when one organization is
 * left, which the branch would otherwise take for resolved, because S-37 is where FR-197 AC-3 says they land. Every
 * other answer — S-04, S-35, S-36, S-43, sign-in — is the branch's still: those are about the account, and come before
 * any organization.
 */
export const rendersChoice = (input: { readonly href: string; readonly refused: boolean }): boolean =>
  input.href === POST_SIGN_IN.CHOOSE_ORGANIZATION || (input.refused && input.href === POST_SIGN_IN.HOME);

/**
 * The address the choice goes on to, as S-37 was reached with it — none after a refusal (§12.5.6's task-267 row (2)):
 * the address the reader asked for was the client's, which they can no longer reach. The first value where the address
 * repeats the name, as `refusalFromSearch` reads its own.
 */
export const choiceReturn = (input: {
  readonly search: ChoiceSearch;
  readonly refusal: AdvisorRefusal | null;
}): string | undefined => {
  if (input.refusal !== null) return undefined;
  const value = input.search.return;
  return typeof value === 'string' ? value : value?.[0];
};

/** The standings a new request from the firm answers — not one still pending, nor one the firm's own scope decides. */
const ANSWERED_BY_A_NEW_REQUEST: ReadonlySet<AdvisorAccessStanding> = new Set([
  ADVISOR_ACCESS_STANDING.REVOKED,
  ADVISOR_ACCESS_STANDING.EXPIRED,
  ADVISOR_ACCESS_STANDING.ENDED,
  ADVISOR_ACCESS_STANDING.DECLINED,
]);

/**
 * Where S-37 offers to ask the client again (§12.5.6's task-267 row (6); `design_spec.md` S-37): the firm the reader
 * administers, entered first so that S-41 acts for it, and S-41 the way on. `null` where the standing is not one a
 * new request answers, or where the reader administers no firm or several — the refusal names no firm, so with two
 * the screen would be guessing which one asks.
 */
export const askAgainFrom = (input: {
  readonly memberships: readonly AccountMembership[];
  readonly standing: AdvisorAccessStanding;
}): { readonly organizationId: string; readonly returnTo: string } | null => {
  if (!ANSWERED_BY_A_NEW_REQUEST.has(input.standing)) return null;
  const firms = input.memberships.filter(
    (membership) =>
      membership.organizationType === ORGANIZATION_TYPE.ADVISOR && administersOrganization(membership.role),
  );
  return firms.length === 1 ? { organizationId: firms[0].organizationId, returnTo: ROUTES.CLIENT_REQUEST } : null;
};
