import { expectedReply, isoWeekday } from './expected-reply';
import type { SupportChannel } from './support-channel';

/** The seeded promise: Monday to Friday, 09:00–18:00, nine working hours, with two of Moldova's August holidays. */
const channel: SupportChannel = {
  address: 'ajutor@easyesg.md',
  workingDays: [1, 2, 3, 4, 5],
  opensAt: '09:00',
  closesAt: '18:00',
  holidays: ['2026-08-27', '2026-08-31'],
  replyWithinHours: 9,
};

/** An instant written as Chișinău reads it, with the offset in force that day spelled out. */
const at = (local: string): Date => new Date(local);

describe('when a request can expect its reply (task 228; FR-212)', () => {
  it.each([
    // The artboard's case: Friday afternoon, in summer (EEST, +03:00) — two hours fifty-six on Friday, the rest on Monday.
    ['a Friday afternoon carries over the weekend', '2026-07-17T15:04:00+03:00', '2026-07-20T16:00:00+03:00'],
    ['before opening, the whole day counts', '2026-07-14T07:00:00+03:00', '2026-07-14T18:00:00+03:00'],
    ['after closing, the next working day counts', '2026-07-14T19:00:00+03:00', '2026-07-15T18:00:00+03:00'],
    ['a Saturday waits for Monday', '2026-07-18T11:00:00+03:00', '2026-07-20T18:00:00+03:00'],
    ['a minute past the hour is rounded up to the next', '2026-07-14T10:20:00+03:00', '2026-07-15T11:00:00+03:00'],
    ['seconds count as a minute begun', '2026-07-14T09:00:01+03:00', '2026-07-15T10:00:00+03:00'],
    ['a holiday is skipped (27 August)', '2026-08-26T15:00:00+03:00', '2026-08-28T15:00:00+03:00'],
    ['a holiday after a weekend is skipped (31 August)', '2026-08-28T12:00:00+03:00', '2026-09-01T12:00:00+03:00'],
    // Winter (EET, +02:00), so the offset is the day's and not the season the suite was written in.
    ['in winter, on Chișinău standard time', '2026-12-04T10:00:00+02:00', '2026-12-07T10:00:00+02:00'],
    // The clock goes back on 25 October 2026: Friday is on +03:00, Monday on +02:00, and the hour is the wall clock's.
    ['across the clock change, by the wall clock', '2026-10-23T15:00:00+03:00', '2026-10-26T15:00:00+02:00'],
  ])('%s', (_case, now, reply) => {
    expect(expectedReply({ channel, now: at(now) }).toISOString()).toBe(at(reply).toISOString());
  });

  it('moves with the promise the artefact makes, with no change to code', () => {
    const now = at('2026-07-17T15:04:00+03:00');
    expect(expectedReply({ channel: { ...channel, replyWithinHours: 2 }, now }).toISOString()).toBe(
      at('2026-07-17T18:00:00+03:00').toISOString(),
    );
    expect(expectedReply({ channel: { ...channel, workingDays: [1, 2, 3, 4, 5, 6] }, now }).toISOString()).toBe(
      at('2026-07-18T16:00:00+03:00').toISOString(),
    );
    expect(expectedReply({ channel: { ...channel, opensAt: '10:00', closesAt: '16:00' }, now }).toISOString()).toBe(
      at('2026-07-21T13:00:00+03:00').toISOString(),
    );
  });

  it('reads a reply at the close of the day as that close, not the next morning', () => {
    expect(expectedReply({ channel, now: at('2026-07-14T09:00:00+03:00') }).toISOString()).toBe(
      at('2026-07-14T18:00:00+03:00').toISOString(),
    );
  });

  it('names ISO weekdays, Monday 1 to Sunday 7', () => {
    expect(isoWeekday('2026-07-13')).toBe(1);
    expect(isoWeekday('2026-07-19')).toBe(7);
  });
});
