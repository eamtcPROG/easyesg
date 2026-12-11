import type { Locale, MessageCatalogue } from '@easyesg/i18n';
import { COMMITTED_CATALOGUES } from '@api/app/messages/committed-catalogues';

/** The months in the order the figures sheet lays them out, each a leaf of `platform.content.worksheet.months`. */
const MONTH_KEYS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'] as const;

const WORKSHEET = 'platform.content.worksheet';
const CALCULATOR = 'core.calculator.words';
/** The one placeholder the set's line carries, replaced by hand because no ICU engine is started here. */
const LABEL = '{label}';

/** Every word the energy worksheet writes, in one language. */
export interface WorksheetWords {
  readonly title: string;
  readonly figuresSheet: string;
  readonly factorsSheet: string;
  readonly guide: string;
  readonly factorSet: (label: string) => string;
  readonly source: string;
  readonly unit: string;
  readonly months: readonly string[];
  readonly total: string;
  readonly energy: string;
  readonly emissions: string;
  readonly totalEnergy: string;
  readonly perUnit: string;
  readonly perMwh: string;
  readonly scope: string;
  readonly reference: string;
  /** A source's name as S-09 lists it, or the neutral name for one this release does not word. */
  readonly sourceName: (key: string) => string;
  /** A unit's name, or its code — a published unit symbol is a reference a reader can cite (task 91.4). */
  readonly unitName: (code: string) => string;
  readonly scopeName: (scope: string) => string;
}

const leafAt = (catalogue: MessageCatalogue, path: string): string | undefined => {
  let node: unknown = catalogue;
  for (const segment of path.split('.')) {
    if (typeof node !== 'object' || node === null) return undefined;
    node = (node as Record<string, unknown>)[segment];
  }
  return typeof node === 'string' ? node : undefined;
};

/**
 * The energy worksheet's words in one language (task 266; `architecture.md` §12.5.6's task-266 row (d)) — its own under
 * `platform.content.worksheet`, and the sources', units' and scopes' names under `core.calculator.words`, which S-09
 * reads too, so a line in the file and a line on the screen are called the same.
 *
 * **Read from the committed catalogues' leaves, not through the ICU engine**: the seed writes the worksheet before any
 * engine is started, as it judges a rule set's wording (task 41.1). A word the release lacks throws rather than writing
 * a key into a file a reader downloads (UX-97), the source's and the unit's fallbacks aside.
 */
export function worksheetWords(locale: Locale): WorksheetWords {
  const catalogue = COMMITTED_CATALOGUES[locale];
  const word = (path: string): string => {
    const resolved = leafAt(catalogue, path);
    if (resolved === undefined) throw new Error(`the energy worksheet has no ${locale} word for ${path}`);
    return resolved;
  };
  const own = (key: string): string => word(`${WORKSHEET}.${key}`);
  const factorSet = own('factor_set');
  if (!factorSet.includes(LABEL)) throw new Error(`the ${locale} line naming the factor set carries no ${LABEL}`);
  const otherSource = word(`${CALCULATOR}.other_source`);

  return {
    title: own('title'),
    figuresSheet: own('figures_sheet'),
    factorsSheet: own('factors_sheet'),
    guide: own('guide'),
    factorSet: (label) => factorSet.replace(LABEL, label),
    source: own('source'),
    unit: own('unit'),
    months: MONTH_KEYS.map((month) => own(`months.${month}`)),
    total: own('total'),
    energy: own('energy'),
    emissions: own('emissions'),
    totalEnergy: own('total_energy'),
    perUnit: own('per_unit'),
    perMwh: own('per_mwh'),
    scope: own('scope'),
    reference: own('reference'),
    sourceName: (key) => leafAt(catalogue, `${CALCULATOR}.sources.${key}`) ?? otherSource,
    unitName: (code) => leafAt(catalogue, `${CALCULATOR}.units.${code}`) ?? code,
    scopeName: (scope) => word(`${CALCULATOR}.scopes.${scope}`),
  };
}
