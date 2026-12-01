import { Inject, Injectable } from '@nestjs/common';
import type { Locale } from '@easyesg/i18n';
import { CLOCK, type Clock } from '@api/contracts/clock.port';
import { calendarDateIn } from '@api/contracts/types/time';
import { HELP_SEARCH_TIMEZONE } from '../constants/help-search.constants';
import type { HelpSearchChip, HelpSearchConsole } from '../models/help-search.model';
import { ChooseHelpSearchChip, type ChooseHelpSearchChipCommand } from '../use-cases/choose-help-search-chip.use-case';
import { ListHelpSearches } from '../use-cases/list-help-searches.use-case';
import { RemoveHelpSearchChip } from '../use-cases/remove-help-search-chip.use-case';

/**
 * A-23 (task 232; `architecture.md` §12.5.6's task-232 row (4)) — the service the admin realm's controller calls, which is
 * why the module exports it, as A-03's is. It reads the clock once per request, today in Chișinău, and hands it to the use
 * cases, so their window is a pure function of what they are given.
 */
@Injectable()
export class HelpSearchConsoleService {
  constructor(
    private readonly listSearches: ListHelpSearches,
    private readonly chooseChip: ChooseHelpSearchChip,
    private readonly removeChip: RemoveHelpSearchChip,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  list(query: { readonly locale: Locale }): Promise<HelpSearchConsole> {
    return this.listSearches.execute({ ...query, today: this.today() });
  }

  choose(command: Omit<ChooseHelpSearchChipCommand, 'today'>): Promise<HelpSearchChip> {
    return this.chooseChip.execute({ ...command, today: this.today() });
  }

  remove(command: { readonly chipId: string }): Promise<HelpSearchChip> {
    return this.removeChip.execute(command);
  }

  private today(): string {
    return calendarDateIn({ instant: this.now(), timezone: HELP_SEARCH_TIMEZONE });
  }
}
