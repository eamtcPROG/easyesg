import type { Locale } from '@easyesg/i18n';
import type { LatestFactorSet } from '@api/contracts/latest-factor-set.port';

/** One language's worksheet: the title S-32's row and the file's properties carry, and the file. */
export interface WrittenWorksheet {
  readonly title: string;
  readonly bytes: Uint8Array;
}

/**
 * S-32's energy worksheet written from a factor set in one language (task 266; `architecture.md` §12.5.6's task-266
 * row (2), (d), (e)) — a sheet of monthly figures per source and unit, each line's year, MWh and tonnes computed by the
 * file's own formulas from a second sheet holding the set's factors. Behind a port because the file is
 * `@easyesg/xlsx-patch`'s and the words the committed catalogues', both adapters' concerns; the use case decides only
 * when one is written and where it goes.
 *
 * **The same set and language write the same bytes**, which is what lets a run that changes nothing publish nothing.
 */
export interface EnergyWorksheetWriter {
  write(input: { readonly set: LatestFactorSet; readonly locale: Locale }): WrittenWorksheet;
}

export const ENERGY_WORKSHEET_WRITER = Symbol('ENERGY_WORKSHEET_WRITER');
