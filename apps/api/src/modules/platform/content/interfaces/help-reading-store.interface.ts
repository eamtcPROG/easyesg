import type { CountedReading } from '../domain/most-read';
import type { GatheredReading } from '../domain/reading-gathering';

export const HELP_READING_STORE = Symbol('HELP_READING_STORE');

/**
 * `config.help_reading` (task 230; `architecture.md` §12.5.6's task-230 row (1)) — one row per article and day, naming no
 * reader. The request tier's alone, and kept with no limit: it adds readings and sums them, and removes nothing.
 */
export interface HelpReadingStore {
  /** Adds each to its row — created with its count, or its count moved. */
  record(input: { readonly gathered: readonly GatheredReading[] }): Promise<void>;

  /** Each article's readings from `from`, a calendar day, onward — in no particular order; ranking is the caller's. */
  countedSince(input: { readonly from: string }): Promise<CountedReading[]>;
}
