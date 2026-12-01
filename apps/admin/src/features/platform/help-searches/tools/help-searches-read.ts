import { API_OUTCOME, type ApiOutcome, type HelpSearchConsole } from '@easyesg/contracts';
import { REALM_READ, realmReadFailureOf, type RealmReadFailure } from '~/realm/tools/realm-read';

/** A-23's read, as the arm its section draws (task 232): the searches themselves when ready. */
export type HelpSearchesRead =
  | { readonly kind: typeof REALM_READ.READY; readonly searches: HelpSearchConsole }
  | RealmReadFailure;

export const readHelpSearchesOutcome = (outcome: ApiOutcome<HelpSearchConsole>): HelpSearchesRead =>
  outcome.status === API_OUTCOME.Ok ? { kind: REALM_READ.READY, searches: outcome.value } : realmReadFailureOf(outcome);
