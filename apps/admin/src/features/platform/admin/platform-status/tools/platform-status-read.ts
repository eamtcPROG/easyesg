import { API_OUTCOME, type ApiOutcome, type PlatformStatusRecord } from '@easyesg/contracts';
import { REALM_READ, realmReadFailureOf, type RealmReadFailure } from '~/realm/tools/realm-read';

/** A-24's read, as the arm its section draws (task 233): the record itself when ready. */
export type PlatformStatusRead =
  | { readonly kind: typeof REALM_READ.READY; readonly record: PlatformStatusRecord }
  | RealmReadFailure;

export const readPlatformStatusOutcome = (outcome: ApiOutcome<PlatformStatusRecord>): PlatformStatusRead =>
  outcome.status === API_OUTCOME.Ok ? { kind: REALM_READ.READY, record: outcome.value } : realmReadFailureOf(outcome);
