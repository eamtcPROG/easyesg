'use client';

import { RELATIONSHIP_STATE, type ClientAccessEntry } from '@easyesg/contracts';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { entryFor, type NamedEntity } from '../../../tools/advisor-access';
import { useAccess } from '../../shared/access-context';
import { AdvisorGone } from './advisor-gone';
import { CodeDialog } from './code-dialog';
import { ReviewForm } from './review-form';

/**
 * The dialogues over *Advisors* (task 119; the grant's own acts over its page since task 289), each open while the
 * address names it — a request's review with the relationship (`?panel=review&relationship=…`, UX-4), the code with none.
 * The review is of **the entry the address names while it still waits** (`entryFor`), or the sentence saying it has
 * moved on.
 *
 * **Each is keyed on its opening**, so the form starts from the page as it was read every time it opens — the dialogues
 * live outside the content that unmounts on close, and a form's defaults are read once, at mount — and the code's
 * dialogue forgets the code it showed. **The key carries the dialogue's name too**: the two are siblings, and keyed on
 * the opening alone the closed ones would share one key.
 */
export function AdvisorDialogs({
  entries,
  entities,
}: {
  readonly entries: readonly ClientAccessEntry[];
  readonly entities: readonly NamedEntity[] | null;
}) {
  const { panel, relationship } = useAccess();
  const opening = (name: string) => (panel === name ? `${name}:open:${relationship ?? ''}` : `${name}:closed`);
  const pending = entryFor({ entries, relationshipId: relationship, state: RELATIONSHIP_STATE.PENDING });

  return (
    <>
      {pending === null ? (
        <AdvisorGone />
      ) : (
        <ReviewForm key={opening(ACCESS_PANEL.REVIEW)} entry={pending} entities={entities} />
      )}
      <CodeDialog key={opening(ACCESS_PANEL.CODE)} />
    </>
  );
}
