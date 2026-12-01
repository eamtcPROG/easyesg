import type { Locale } from '@easyesg/i18n';
import { HELP_SEARCH_CHIPS_MAX, HELP_SEARCH_WINDOW_DAYS } from '../constants/help-search.constants';
import { foldedWords } from '../domain/folded-words';
import { helpSearchWindow } from '../domain/help-search-window';
import {
  HelpSearchChipTakenError,
  HelpSearchChipsFullError,
  HelpSearchNotListedError,
  HelpSearchWordsBlankError,
} from '../errors/content.errors';
import { CHIPS_FULL, type HelpSearchStore, WORDS_CHOSEN } from '../interfaces/help-search-store.interface';
import type { HelpSearchChip } from '../models/help-search.model';

export interface ChooseHelpSearchChipCommand {
  readonly locale: Locale;
  /** The recorded words, as A-23 lists them — folded again here, so a caller cannot choose under other words. */
  readonly words: string;
  /** What the chip reads, as the operator wrote it. */
  readonly label: string;
  /** Today in Chișinău — the window the words must have been searched in. */
  readonly today: string;
}

/**
 * An operator chooses a search for S-32's *Others searched for* (task 232; §12.5.6's task-232 row (4)). **Chosen from
 * what A-23 lists**: the words must have been searched, or reported, in that language in its window. At most five chips
 * a language, and one per words; the store judges both under one lock. Live at once — nothing is drafted or reviewed.
 */
export class ChooseHelpSearchChip {
  constructor(private readonly store: HelpSearchStore) {}

  async execute(command: ChooseHelpSearchChipCommand): Promise<HelpSearchChip> {
    const words = foldedWords({ text: command.words, locale: command.locale });
    const label = command.label.replace(/\s+/gu, ' ').trim();
    if (label === '') throw new HelpSearchWordsBlankError();
    const { from } = helpSearchWindow({ today: command.today, days: HELP_SEARCH_WINDOW_DAYS });
    if (!(await this.store.wasSearched({ locale: command.locale, words, from }))) throw new HelpSearchNotListedError();
    const chosen = await this.store.choose({ locale: command.locale, words, label, limit: HELP_SEARCH_CHIPS_MAX });
    if (chosen === CHIPS_FULL) throw new HelpSearchChipsFullError();
    if (chosen === WORDS_CHOSEN) throw new HelpSearchChipTakenError();
    return chosen;
  }
}
