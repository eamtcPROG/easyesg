import type { SiteFields } from './site-fields';
import { draftOf } from './values';

/**
 * What a site's card calls it beside its number (task 292), or `null` where nothing says yet.
 *
 * **The company's own name for it, where its record gave one** (task 180.3): that is the api's name for the row whatever
 * is answered in it, so correcting the address changes the field and not the title. **Else its street or its town as
 * they stand**: the api names such a row by its answer, and only at the step's next read — a card titled by the street
 * the reader has just replaced would contradict the field under it.
 */
export function siteNameOf({ served, held }: { readonly served: SiteFields; readonly held: SiteFields }): string | null {
  const given = served.address.dimensionLabel;
  if (given !== null && given !== draftOf(served.address) && given !== draftOf(served.city)) return given;
  return draftOf(held.address) || draftOf(held.city) || null;
}
