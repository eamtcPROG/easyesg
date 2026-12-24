import { GHG_SCOPE, type GhgScope } from '@easyesg/contracts';
import { searchFolded } from '@easyesg/i18n';
import { CONSOLE_LOCALE } from '~/i18n';
import { ROW_CHANGE, placedBy, type EditedRow } from '../editing/edited-rows';
import type { FactorSource } from './factor-sources';

/**
 * Which of a revision's sources its table shows, and under which heading (task 295.2; `A-05-rules`): grouped by the
 * scope they count toward, narrowed by a word and by *Toate · Domeniul 1 · Domeniul 2 · Schimbate*. A source the draft
 * adds stands over them all until it is published, whichever scope it is being given.
 */
export const FACTOR_SHOW = {
  ALL: 'all',
  SCOPE_1: 'scope-1',
  SCOPE_2: 'scope-2',
  CHANGED: 'changed',
} as const;

export type FactorShow = (typeof FACTOR_SHOW)[keyof typeof FACTOR_SHOW];

/** The filter an address asks for, or every source for one that is not this table's. */
export const factorShowOf = (asked: string | undefined): FactorShow =>
  Object.values(FACTOR_SHOW).find((show) => show === asked) ?? FACTOR_SHOW.ALL;

type Row = EditedRow<FactorSource>;

const SHOWN: Readonly<Record<FactorShow, (row: Row) => boolean>> = {
  [FACTOR_SHOW.ALL]: () => true,
  [FACTOR_SHOW.SCOPE_1]: (row) => placedBy(row).ghgScope === GHG_SCOPE.SCOPE_1,
  [FACTOR_SHOW.SCOPE_2]: (row) => placedBy(row).ghgScope === GHG_SCOPE.SCOPE_2_LOCATION_BASED,
  [FACTOR_SHOW.CHANGED]: (row) => row.change !== ROW_CHANGE.NONE,
};

export const countFactors = (rows: readonly Row[], show: FactorShow): number => rows.filter(SHOWN[show]).length;

/** The heading over what the draft adds. A scope's own key is its heading's. */
export const NEW_SOURCES = 'new';

export interface FactorGroup {
  readonly key: GhgScope | typeof NEW_SOURCES;
  readonly rows: readonly Row[];
}

export function factorGroups(input: {
  readonly rows: readonly Row[];
  readonly show: FactorShow;
  readonly search: string;
  readonly nameOf: (key: string) => string;
}): readonly FactorGroup[] {
  const words = searchFolded({ text: input.search, locale: CONSOLE_LOCALE });
  const shown = input.rows.filter(
    (row) => SHOWN[input.show](row) && searchFolded({ text: input.nameOf(row.id), locale: CONSOLE_LOCALE }).includes(words),
  );
  const inForce = shown.filter((row) => row.change !== ROW_CHANGE.ADDED);
  return [
    { key: NEW_SOURCES, rows: shown.filter((row) => row.change === ROW_CHANGE.ADDED) } as const,
    ...Object.values(GHG_SCOPE).map((scope) => ({
      key: scope,
      rows: inForce.filter((row) => placedBy(row).ghgScope === scope),
    })),
  ].filter((group) => group.rows.length > 0);
}
