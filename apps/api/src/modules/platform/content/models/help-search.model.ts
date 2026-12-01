import type { Locale } from '@easyesg/i18n';

/**
 * What A-23 reads (task 232; `architecture.md` §12.5.6's task-232 row (4), (5)).
 */

/** One set of folded words among the frequent: how often it was searched, and what its latest search kept. */
export interface FrequentSearch {
  readonly words: string;
  readonly searches: number;
  readonly latestMatched: number;
  readonly lastSearchedAt: Date;
}

/** One set of folded words that went unanswered: searches that kept nothing, and readers who said so. */
export interface UnansweredSearch {
  readonly words: string;
  readonly times: number;
  /** How many of `times` a reader sent from *Nothing here answered it?*. */
  readonly reports: number;
  readonly lastSearchedAt: Date;
}

/** A search an operator chose for S-32's *Others searched for*, as they wrote it. */
export interface HelpSearchChip {
  readonly id: string;
  readonly locale: Locale;
  /** The recorded words it was chosen from. */
  readonly words: string;
  /** What the chip reads, and what it searches. */
  readonly label: string;
  readonly chosenAt: Date;
}

/** A-23 for one language over its window. */
export interface HelpSearchConsole {
  readonly locale: Locale;
  /** The window's first and last day, in Chișinău. */
  readonly from: string;
  readonly to: string;
  readonly frequent: readonly FrequentSearch[];
  readonly unanswered: readonly UnansweredSearch[];
  readonly chips: readonly HelpSearchChip[];
}
