import { API_OUTCOME, type ApiOutcome, type RequesterErasurePreview } from '@easyesg/contracts';
import { REALM_READ, realmReadFailureOf, type RealmReadFailure } from '~/realm/tools/realm-read';

/** What stands between a preview and its erasure (task 197), or that nothing does. */
export const ERASURE_STANDING = {
  /** It can be carried out. */
  READY: 'ready',
  /** An organization with other members would lose its only administrator. */
  HELD_BACK: 'held_back',
  /** The ticket already has an erasure on record. */
  RECORDED: 'recorded',
} as const;

export type ErasureStanding = (typeof ERASURE_STANDING)[keyof typeof ERASURE_STANDING];

/** A recorded erasure first: whoever is an administrator of what, the ticket erases nothing again. */
export const erasureStandingOf = (preview: RequesterErasurePreview): ErasureStanding => {
  if (preview.recorded) return ERASURE_STANDING.RECORDED;
  return preview.heldBackBy.length > 0 ? ERASURE_STANDING.HELD_BACK : ERASURE_STANDING.READY;
};

export type RequesterErasureRead =
  | { readonly kind: typeof REALM_READ.READY; readonly preview: RequesterErasurePreview }
  | RealmReadFailure;

/** The preview's answer as the arm the dialogue draws. */
export const readRequesterErasure = (outcome: ApiOutcome<RequesterErasurePreview>): RequesterErasureRead =>
  outcome.status === API_OUTCOME.Ok
    ? { kind: REALM_READ.READY, preview: outcome.value }
    : realmReadFailureOf(outcome);
