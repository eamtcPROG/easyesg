import { HELP_VOTE_ANSWER } from '../constants/help-vote.constants';
import type { HelpVoteStore } from '../interfaces/help-vote-store.interface';
import { HelpVotes } from './help-votes.service';

describe('HelpVotes (task 231)', () => {
  const store = (count: { yes: number; no: number }) => {
    const months: string[] = [];
    const port: HelpVoteStore = {
      record: ({ month }) => {
        months.push(month);
        return Promise.resolve(count);
      },
      countFor: ({ month }) => {
        months.push(month);
        return Promise.resolve(count);
      },
      countsFor: ({ keys, month }) => {
        months.push(month);
        return Promise.resolve(new Map(keys.filter((key) => key === 'locking').map((key) => [key, count])));
      },
    };
    return { port, months };
  };

  it('counts in the month it is in Chișinău, not in UTC', async () => {
    const { port, months } = store({ yes: 1, no: 0 });
    // 22:30 UTC on 30 November is half past midnight on 1 December in Chișinău.
    const votes = new HelpVotes(port, () => new Date('2026-11-30T22:30:00Z'));
    await votes.record({ key: 'locking', answer: HELP_VOTE_ANSWER.YES });
    await votes.shown({ key: 'locking' });
    expect(months).toEqual(['2026-12-01', '2026-12-01']);
  });

  it('answers the month’s counts after the vote, and nothing beneath the twentieth', async () => {
    const now = () => new Date('2026-12-10T10:00:00Z');
    await expect(
      new HelpVotes(store({ yes: 12, no: 7 }).port, now).record({ key: 'locking', answer: HELP_VOTE_ANSWER.NO }),
    ).resolves.toEqual({ yes: null, votes: null });
    await expect(
      new HelpVotes(store({ yes: 12, no: 8 }).port, now).record({ key: 'locking', answer: HELP_VOTE_ANSWER.NO }),
    ).resolves.toEqual({ yes: 12, votes: 20 });
  });

  it('reads several articles’ votes in this month at once, showing nothing for one nobody voted on (task 236)', async () => {
    const { port, months } = store({ yes: 15, no: 5 });
    const votes = new HelpVotes(port, () => new Date('2026-11-30T22:30:00Z'));
    const shown = await votes.shownFor({ keys: ['locking', 'exporting'] });
    expect([...shown]).toEqual([
      ['locking', { yes: 15, votes: 20 }],
      ['exporting', { yes: null, votes: null }],
    ]);
    expect(months).toEqual(['2026-12-01']);
  });
});
