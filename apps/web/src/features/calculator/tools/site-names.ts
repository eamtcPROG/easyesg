import type { CalcSite } from '@easyesg/contracts';

/** A site as S-09 shows it: where its lines are filed, and what it is called. */
export interface NamedSite {
  readonly ordinal: number;
  readonly name: string;
}

/**
 * What the calculator calls the report's sites: each by the name B1 gives it, and one nothing has described by its place
 * in the list, as B1 numbers it. **Named over the whole list before any of it is shown alone**, and never off the ordinal
 * — which is where a site is stored, and stays its own when one before it is removed (task 313).
 */
export const namedSites = (input: {
  readonly sites: readonly CalcSite[];
  readonly unnamed: (position: number) => string;
}): readonly NamedSite[] =>
  input.sites.map((site, index) => ({ ordinal: site.ordinal, name: site.name ?? input.unnamed(index + 1) }));
