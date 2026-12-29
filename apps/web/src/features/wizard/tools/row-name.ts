import type { AutosaveState } from './autosave-state';
import { heldAnswerIn } from './held-answer';
import type { ListRow } from './list-row';
import { siteFieldsOf } from './site-fields';
import { siteNameOf } from './site-name';
import { STEP_ENTRY } from './step-layout';

/** What a row is called, and the language of the words where it is not the page's — EFRAG names waste in English alone. */
export interface RowName {
  readonly text: string;
  readonly lang: string | null;
}

/**
 * What the report calls a numbered row beside its number (task 313), or `null` where nothing has described it yet and
 * for a row its member names. **One of B1's sites is read as it stands**, as its card's title is, so *Remove* and the
 * question it asks name the site the reader is looking at rather than the one the step was read with.
 */
export function givenNameIn({ state, row }: { readonly state: AutosaveState; readonly row: ListRow }): string | null {
  if (row.kind === STEP_ENTRY.CLASSIFICATION) return null;
  const site = siteFieldsOf(row);
  if (site === null) return row.fields[0]?.dimensionLabel ?? null;
  return siteNameOf({
    served: site,
    held: {
      address: heldAnswerIn(state, site.address),
      postalCode: heldAnswerIn(state, site.postalCode),
      city: heldAnswerIn(state, site.city),
      country: heldAnswerIn(state, site.country),
      coordinates: heldAnswerIn(state, site.coordinates),
    },
  });
}
