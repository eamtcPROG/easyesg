import type { Locale } from '@easyesg/i18n';
import { HELP_SEARCHES_LISTED, HELP_SEARCH_WINDOW_DAYS } from '../constants/help-search.constants';
import { helpSearchWindow } from '../domain/help-search-window';
import type { HelpSearchStore } from '../interfaces/help-search-store.interface';
import type { HelpSearchConsole } from '../models/help-search.model';

/**
 * A-23's read (task 232; §12.5.6's task-232 row (4)): for one language over the last thirty days in Chișinău, the frequent
 * searches, the unanswered ones and the chips chosen. `today` is the caller's, so the window is the clock's once.
 */
export class ListHelpSearches {
  constructor(private readonly store: HelpSearchStore) {}

  async execute(query: { readonly locale: Locale; readonly today: string }): Promise<HelpSearchConsole> {
    const window = helpSearchWindow({ today: query.today, days: HELP_SEARCH_WINDOW_DAYS });
    const listed = { locale: query.locale, from: window.from, limit: HELP_SEARCHES_LISTED };
    const [frequent, unanswered, chips] = await Promise.all([
      this.store.frequentSince(listed),
      this.store.unansweredSince(listed),
      this.store.chips({ locale: query.locale }),
    ]);
    return { locale: query.locale, ...window, frequent, unanswered, chips };
  }
}
