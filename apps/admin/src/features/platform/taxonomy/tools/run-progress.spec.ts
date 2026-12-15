import { describe, expect, it } from 'vitest';
import type { MigrationTallyEntry } from '@easyesg/contracts';
import { ACT_FOLLOWED_MS, reportsIn, retryOffered, revertOffered, runIsFollowed, runIsMoving, runShowsActDone, shownStatuses } from './run-progress';

const tally = (counts: Record<string, number>): MigrationTallyEntry[] =>
  ['migrated', 'awaiting_review', 'accepted', 'declined', 'reverted', 'failed', 'skipped'].map((status) => ({
    status: status as MigrationTallyEntry['status'],
    reports: counts[status] ?? 0,
  }));

describe('a run’s progress on A-04 (task 67.7)', () => {
  it('polls while reports are pending and the run stands, and stops once settled or reverted', () => {
    expect(runIsMoving({ pending: 3, revertedAt: null })).toBe(true);
    expect(runIsMoving({ pending: 0, revertedAt: null })).toBe(false);
    expect(runIsMoving({ pending: 3, revertedAt: 1_800_000_000_000 })).toBe(false);
  });

  it('follows a run for a minute after a retry until nothing failed, and after a revert until nothing is left to put back (task 264)', () => {
    const pressedAt = 1_800_000_000_000;
    const retried = { pending: 0, revertedAt: null, tally: tally({ migrated: 1, failed: 1 }) };
    expect(runIsFollowed({ run: retried, presses: [pressedAt], now: pressedAt + 3_000 })).toBe(true);
    expect(runIsFollowed({ run: { ...retried, tally: tally({ migrated: 2 }) }, presses: [pressedAt], now: pressedAt + 3_000 })).toBe(false);
    // A retry that failed again leaves the run as it was: the minute alone ends the poll.
    expect(runIsFollowed({ run: retried, presses: [pressedAt], now: pressedAt + ACT_FOLLOWED_MS - 1 })).toBe(true);
    expect(runIsFollowed({ run: retried, presses: [pressedAt], now: pressedAt + ACT_FOLLOWED_MS })).toBe(false);

    const reverted = { pending: 0, revertedAt: pressedAt, tally: tally({ migrated: 1, awaiting_review: 1 }) };
    expect(runIsFollowed({ run: reverted, presses: [pressedAt], now: pressedAt + 3_000 })).toBe(true);
    expect(runIsFollowed({ run: { ...reverted, tally: tally({ reverted: 1, awaiting_review: 1 }) }, presses: [pressedAt], now: pressedAt + 3_000 })).toBe(true);
    // An accepted report stays as its organization decided, and a failed one was never moved: neither waits on a revert.
    expect(runIsFollowed({ run: { ...reverted, tally: tally({ reverted: 1, accepted: 1, failed: 1 }) }, presses: [pressedAt], now: pressedAt + 3_000 })).toBe(false);

    // The latest press is what the minute counts from; with none, only a moving run polls.
    expect(runIsFollowed({ run: retried, presses: [pressedAt - ACT_FOLLOWED_MS, pressedAt], now: pressedAt + 3_000 })).toBe(true);
    expect(runIsFollowed({ run: retried, presses: [], now: pressedAt })).toBe(false);
    expect(runIsFollowed({ run: { ...retried, pending: 1 }, presses: [], now: pressedAt })).toBe(true);
  });

  it('reads a run as done with nothing failed while it stands, and with nothing left migrated or awaiting review once reverted', () => {
    expect(runShowsActDone({ revertedAt: null, tally: tally({ migrated: 3, skipped: 1 }) })).toBe(true);
    expect(runShowsActDone({ revertedAt: null, tally: tally({ failed: 1 }) })).toBe(false);
    expect(runShowsActDone({ revertedAt: 1, tally: tally({ reverted: 2, accepted: 1 }) })).toBe(true);
    expect(runShowsActDone({ revertedAt: 1, tally: tally({ reverted: 1, migrated: 1 }) })).toBe(false);
    expect(runShowsActDone({ revertedAt: 1, tally: tally({ awaiting_review: 1 }) })).toBe(false);
  });

  it('offers a retry only where a report failed and the run stands, and a revert once', () => {
    expect(retryOffered({ tally: tally({ failed: 1 }), revertedAt: null })).toBe(true);
    expect(retryOffered({ tally: tally({ migrated: 4 }), revertedAt: null })).toBe(false);
    expect(retryOffered({ tally: tally({ failed: 1 }), revertedAt: 1 })).toBe(false);
    expect(revertOffered({ revertedAt: null })).toBe(true);
    expect(revertOffered({ revertedAt: 1 })).toBe(false);
  });

  it('reads a status’s count, and shows only the statuses some report holds, in order', () => {
    const counts = tally({ skipped: 2, migrated: 5 });
    expect(reportsIn(counts, 'migrated')).toBe(5);
    expect(reportsIn([], 'migrated')).toBe(0);
    expect(shownStatuses(counts)).toEqual(['migrated', 'skipped']);
  });
});
