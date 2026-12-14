import { describe, expect, it } from 'vitest';
import { POLL_BACKOFF_CAP, nextPollDelay, untilNextPoll } from './poll-schedule';

/** OQ-36's schedule (task 50.2.1): the interval while a poll succeeds, full-jitter exponential after it fails. */
describe('nextPollDelay', () => {
  it('waits the interval while the poll succeeds', () => {
    expect(nextPollDelay({ interval: 60_000, failures: 0, random: () => 0 })).toBe(60_000);
  });

  it('draws from zero up to the interval doubled per failure', () => {
    expect(nextPollDelay({ interval: 60_000, failures: 1, random: () => 0 })).toBe(0);
    expect(nextPollDelay({ interval: 60_000, failures: 1, random: () => 0.5 })).toBe(60_000);
    expect(nextPollDelay({ interval: 60_000, failures: 2, random: () => 0.5 })).toBe(120_000);
  });

  it('never waits past the five-minute cap, however long the failures run', () => {
    expect(nextPollDelay({ interval: 60_000, failures: 30, random: () => 0.999_999 })).toBeLessThan(POLL_BACKOFF_CAP);
    expect(nextPollDelay({ interval: 60_000, failures: 3, random: () => 0.999_999 })).toBe(299_999);
  });
});

/** A poll drawn again — another screen's frame — keeps the schedule its last read set (task 276.4). */
describe('untilNextPoll', () => {
  const READ_AT = 1_000_000;

  it('is the whole wait where nothing has been read, and at the read itself', () => {
    expect(untilNextPoll({ wait: 60_000, readAt: 0, now: READ_AT })).toBe(60_000);
    expect(untilNextPoll({ wait: 60_000, readAt: READ_AT, now: READ_AT })).toBe(60_000);
  });

  it('is what is left of it afterwards, so a later mount lengthens nothing', () => {
    expect(untilNextPoll({ wait: 60_000, readAt: READ_AT, now: READ_AT + 45_000 })).toBe(15_000);
  });

  it('is never nothing: overdue — a tab hidden past its turn — asks again in a second, not at once and for ever', () => {
    expect(untilNextPoll({ wait: 60_000, readAt: READ_AT, now: READ_AT + 59_900 })).toBe(1_000);
    expect(untilNextPoll({ wait: 60_000, readAt: READ_AT, now: READ_AT + 600_000 })).toBe(1_000);
  });
});
