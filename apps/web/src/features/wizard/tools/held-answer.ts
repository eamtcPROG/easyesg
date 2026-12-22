import type { DisclosureField } from '@easyesg/contracts';
import { unacknowledgedAnswer, writeKey, type AutosaveState } from './autosave-state';
import { withCommitted, withPending } from './values';

/**
 * A field as it stands in the queue's state (task 292): as it was read, then as the api last acknowledged it, then as the
 * reader has just answered it. For what is drawn from an answer rather than typed into it — a site's pin, its title, where
 * its neighbours are.
 */
export function heldAnswerIn(state: AutosaveState, field: DisclosureField): DisclosureField {
  const key = writeKey(field);
  return withPending(withCommitted(field, state.committed[key]), unacknowledgedAnswer(state, key));
}
