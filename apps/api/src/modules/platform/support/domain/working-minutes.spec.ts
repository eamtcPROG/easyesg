import { expectedReply } from './expected-reply';
import type { SupportChannel } from './support-channel';
import { workingMinutesBetween } from './working-minutes';

/** The seeded promise: Monday to Friday, 09:00–18:00, with two of Moldova's August holidays. */
const channel: SupportChannel = {
  address: 'ajutor@easyesg.md',
  workingDays: [1, 2, 3, 4, 5],
  opensAt: '09:00',
  closesAt: '18:00',
  holidays: ['2026-08-27', '2026-08-31'],
  replyWithinHours: 9,
};

const at = (local: string): Date => new Date(local);
const between = (from: string, to: string): number => workingMinutesBetween({ channel, from: at(from), to: at(to) });

describe('support’s working minutes between two instants (task 239)', () => {
  it.each([
    ['within one working day', '2026-07-14T10:00:00+03:00', '2026-07-14T14:20:00+03:00', 260],
    ['before opening counts from the opening', '2026-07-14T07:00:00+03:00', '2026-07-14T10:00:00+03:00', 60],
    ['after closing counts nothing that evening', '2026-07-14T17:00:00+03:00', '2026-07-14T22:00:00+03:00', 60],
    ['a weekend counts nothing', '2026-07-17T17:00:00+03:00', '2026-07-20T10:00:00+03:00', 120],
    ['a holiday counts nothing (27 August)', '2026-08-26T17:00:00+03:00', '2026-08-28T10:00:00+03:00', 120],
    ['a whole working day is nine hours', '2026-07-14T00:00:00+03:00', '2026-07-15T00:00:00+03:00', 540],
    ['seconds count as a fraction of a minute', '2026-07-14T10:00:00+03:00', '2026-07-14T10:00:30+03:00', 0.5],
    ['across the clock change, by the wall clock', '2026-10-23T17:00:00+03:00', '2026-10-26T10:00:00+02:00', 120],
    ['in winter, on Chișinău standard time', '2026-12-04T09:30:00+02:00', '2026-12-04T11:00:00+02:00', 90],
  ])('%s', (_case, from, to, minutes) => {
    expect(between(from, to)).toBeCloseTo(minutes, 6);
  });

  it('is nothing where the answer is not after the sending', () => {
    expect(between('2026-07-14T12:00:00+03:00', '2026-07-14T12:00:00+03:00')).toBe(0);
    expect(between('2026-07-14T12:00:00+03:00', '2026-07-14T11:00:00+03:00')).toBe(0);
  });

  it('measures the promise’s own hours: from a sending to its expected reply is the reply-within', () => {
    // The two functions count one calendar, forward and between — the median and the promise beside it agree.
    for (const sent of ['2026-07-17T15:04:00+03:00', '2026-08-26T15:00:00+03:00', '2026-10-23T15:00:00+03:00']) {
      const reply = expectedReply({ channel, now: at(sent) });
      // `expectedReply` rounds up to the hour, so the minutes measured are the promise plus what the rounding added.
      const minutes = workingMinutesBetween({ channel, from: at(sent), to: reply });
      expect(minutes).toBeGreaterThanOrEqual(channel.replyWithinHours * 60);
      expect(minutes).toBeLessThan(channel.replyWithinHours * 60 + 60);
    }
  });
});
