import {
  RELATIONSHIP_STATE,
  type GrantAdvisorAccessRequest,
  type RelationshipState,
} from '@easyesg/contracts';
import { STATUS_MEANING, type StatusMeaning } from '@easyesg/ui';
import { legalDate } from '@/lib/legal-date';

/**
 * S-16's *Advisor access* as decisions (task 119; `design_spec.md` S-16's client half): which entry a dialogue may act
 * on, what a choice of entities opens, and the grant a form sends. Pure, so each is a unit case.
 */

/**
 * How long a decline's reason may be — the api's bound on the decline (`DeclineAdvisorRequestRequestDto`), said at the
 * field so the form refuses it before the api does.
 */
export const DECLINE_REASON_MAX_LENGTH = 500;

/** One of the organization's reporting entities, as a picker offers it. */
export interface NamedEntity {
  readonly id: string;
  readonly name: string;
}

/**
 * A waiting request asks something of the reader; a grant is running; a decline is history — a firm's or, since task
 * 246, a monitoring organization's.
 */
export const relationshipMeaningOf = (state: RelationshipState): StatusMeaning => {
  if (state === RELATIONSHIP_STATE.PENDING) return STATUS_MEANING.WAITING;
  if (state === RELATIONSHIP_STATE.ACTIVE) return STATUS_MEANING.DONE;
  return STATUS_MEANING.INACTIVE;
};

/**
 * The entry a dialogue is about: the one the address names, **in the state that dialogue acts on** — a review on a
 * waiting request, a change or a revocation on a grant. A firm's entry or, since task 246, a monitoring organization's. Anything else — an id not in the region, or an entry whose
 * state moved since the link was made — is `null`, which the dialogue says rather than offering an act the api would
 * refuse.
 */
export const entryFor = <Entry extends { readonly id: string; readonly state: RelationshipState }>(input: {
  readonly entries: readonly Entry[];
  readonly relationshipId: string | null;
  readonly state: RelationshipState;
}): Entry | null =>
  input.entries.find((entry) => entry.id === input.relationshipId && entry.state === input.state) ?? null;

/** The entities a choice opens, in the organization's order — empty for none, which the dialogue says plainly. */
export const chosenEntities = (input: {
  readonly entities: readonly NamedEntity[];
  readonly chosen: Readonly<Record<string, boolean>>;
}): readonly NamedEntity[] => input.entities.filter((entity) => input.chosen[entity.id] === true);

/**
 * The grant a review or a change sends: the chosen entities, and the last day in the reporter's zone or none
 * (`legal-date.ts` says why the zone is the reporter's).
 */
export const grantRequest = (input: {
  readonly entities: readonly NamedEntity[];
  readonly chosen: Readonly<Record<string, boolean>>;
  readonly lastDay: string;
}): GrantAdvisorAccessRequest => ({
  entityIds: chosenEntities(input).map((entity) => entity.id),
  expiresOn: legalDate(input.lastDay),
});
