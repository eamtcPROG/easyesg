import { Inject, Injectable } from '@nestjs/common';
import { CLOCK, type Clock } from '@api/contracts/clock.port';
import { calendarDateIn } from '@api/contracts/types/time';
import {
  HELP_VOTES_SHOWN_FROM,
  HELP_VOTE_TIMEZONE,
  type HelpVoteAnswer,
} from '../constants/help-vote.constants';
import { type ShownVotes, shownVotes, voteMonth } from '../domain/help-vote';
import { HELP_VOTE_STORE, type HelpVoteStore } from '../interfaces/help-vote-store.interface';

const NO_VOTES = { yes: 0, no: 0 } as const;

/**
 * S-33's *Did this answer your question?*, counted (task 231; `architecture.md` §12.5.6's task-231 row). **A vote is
 * written in its own request** (row (2)) — a press, not a page load — and answered with the month's counts after it, so
 * what the reader is shown next is what was recorded. Whether the article is in force is the caller's to check.
 */
@Injectable()
export class HelpVotes {
  constructor(
    @Inject(HELP_VOTE_STORE) private readonly store: HelpVoteStore,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async record(input: { readonly key: string; readonly answer: HelpVoteAnswer }): Promise<ShownVotes> {
    const count = await this.store.record({ ...input, month: this.month() });
    return shownVotes({ count, shownFrom: HELP_VOTES_SHOWN_FROM });
  }

  async shown(input: { readonly key: string }): Promise<ShownVotes> {
    const count = await this.store.countFor({ ...input, month: this.month() });
    return shownVotes({ count, shownFrom: HELP_VOTES_SHOWN_FROM });
  }

  /**
   * Several articles' votes this month, as a reader may see each (task 236; §12.5.6's task-236 row (5)) — the library's
   * list, which S-34's *While you write* names an article's share of *yes* from. A key nobody voted on shows nothing.
   */
  async shownFor(input: { readonly keys: readonly string[] }): Promise<ReadonlyMap<string, ShownVotes>> {
    const counts = await this.store.countsFor({ ...input, month: this.month() });
    return new Map(
      input.keys.map((key) => [key, shownVotes({ count: counts.get(key) ?? NO_VOTES, shownFrom: HELP_VOTES_SHOWN_FROM })]),
    );
  }

  /** This month in Chișinău, as its first day. */
  private month(): string {
    return voteMonth({ today: calendarDateIn({ instant: this.now(), timezone: HELP_VOTE_TIMEZONE }) });
  }
}
