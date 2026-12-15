import type { Locale } from '@easyesg/i18n';
import type { HelpSearchKind } from '../constants/help-search.constants';
import type { FrequentSearch, HelpSearchChip, UnansweredSearch } from '../models/help-search.model';

export const HELP_SEARCH_STORE = Symbol('HELP_SEARCH_STORE');

/**
 * `config.help_search` and `config.help_search_chip` (task 232; `architecture.md` §12.5.6's task-232 row) — the request
 * tier records a search and reads both, and chooses and removes a chip; the worker deletes searches past their twelve
 * months and touches nothing else.
 *
 * **A window starts at a calendar day in Chișinău** (`from`), which the adapter turns into its first instant there, so
 * A-23 and *Asked most this month* count the same thirty days.
 */
export interface HelpSearchStore {
  /** One search or one report — `matched` the articles a search kept, `null` for a report. */
  record(input: {
    readonly kind: HelpSearchKind;
    readonly words: string;
    readonly locale: Locale;
    readonly matched: number | null;
  }): Promise<void>;

  /** Searches grouped by words from `from` onward, most first, ties to the latest, at most `limit`. */
  frequentSince(input: { readonly locale: Locale; readonly from: string; readonly limit: number }): Promise<FrequentSearch[]>;

  /** Searches that kept nothing and reports, grouped by words from `from` onward, most first, at most `limit`. */
  unansweredSince(input: { readonly locale: Locale; readonly from: string; readonly limit: number }): Promise<UnansweredSearch[]>;

  /** Whether these words were searched, or reported, in that language from `from` onward. */
  wasSearched(input: { readonly locale: Locale; readonly words: string; readonly from: string }): Promise<boolean>;

  /** A language's chips, in the order chosen. */
  chips(input: { readonly locale: Locale }): Promise<HelpSearchChip[]>;

  /**
   * Adds a chip **unless the language holds `limit` already or one chosen from the same words** — judged under a lock on
   * the language, so two operators choosing at once cannot pass five between them. Answers the chip, or why not.
   */
  choose(input: {
    readonly locale: Locale;
    readonly words: string;
    readonly label: string;
    readonly limit: number;
  }): Promise<HelpSearchChip | typeof CHIPS_FULL | typeof WORDS_CHOSEN>;

  /** Removes a chip, answering it — or `null` where no chip has that id. */
  remove(input: { readonly chipId: string }): Promise<HelpSearchChip | null>;

  /** Deletes every search made more than `months` calendar months before `asOf`, and answers how many it deleted. */
  purgeOlderThan(input: { readonly asOf: Date; readonly months: number }): Promise<number>;
}

/** `choose`'s two refusals — the language holds its five, or those words are chosen already. */
export const CHIPS_FULL = Symbol('CHIPS_FULL');
export const WORDS_CHOSEN = Symbol('WORDS_CHOSEN');
