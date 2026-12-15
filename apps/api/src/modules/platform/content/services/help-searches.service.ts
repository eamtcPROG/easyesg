import { Inject, Injectable } from '@nestjs/common';
import type { Locale } from '@easyesg/i18n';
import { HELP_SEARCH_KIND } from '../constants/help-search.constants';
import { foldedWords } from '../domain/folded-words';
import { HELP_SEARCH_STORE, type HelpSearchStore } from '../interfaces/help-search-store.interface';

/**
 * S-32's searches, recorded, and the chips it shows (task 232; `architecture.md` §12.5.6's task-232 row (1) … (3), (5)) —
 * what a reader with no session reaches. **Each row is written in its own request**: one insert per search leaves
 * nothing to gather, unlike a reading. Nothing here names the reader, so nothing here reads a session.
 */
@Injectable()
export class HelpSearches {
  constructor(@Inject(HELP_SEARCH_STORE) private readonly store: HelpSearchStore) {}

  /** A search whose results loaded in a browser, with how many articles it kept — the web's count, which ran it. */
  async record(input: { readonly words: string; readonly locale: Locale; readonly matched: number }): Promise<void> {
    await this.store.record({
      kind: HELP_SEARCH_KIND.SEARCH,
      words: foldedWords({ text: input.words, locale: input.locale }),
      locale: input.locale,
      matched: input.matched,
    });
  }

  /** What a reader typed into *Nothing here answered it?* — a row A-23 lists among the unanswered (row (3)). */
  async report(input: { readonly words: string; readonly locale: Locale }): Promise<void> {
    await this.store.record({
      kind: HELP_SEARCH_KIND.REPORT,
      words: foldedWords({ text: input.words, locale: input.locale }),
      locale: input.locale,
      matched: null,
    });
  }

  /** The labels S-32's *Others searched for* shows in a language, in the order they were chosen (row (5)). */
  async chosen(input: { readonly locale: Locale }): Promise<readonly string[]> {
    return (await this.store.chips(input)).map((chip) => chip.label);
  }
}
