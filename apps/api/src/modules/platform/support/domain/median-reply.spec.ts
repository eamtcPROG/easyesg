import { MEDIAN_REPLY_SHOWN_FROM, medianReply } from './median-reply';
import type { SupportChannel } from './support-channel';

const channel: SupportChannel = {
  address: 'ajutor@easyesg.md',
  workingDays: [1, 2, 3, 4, 5],
  opensAt: '09:00',
  closesAt: '18:00',
  holidays: [],
  replyWithinHours: 9,
};

/** A request sent at 09:00 on Tuesday 14 July 2026 and first answered `minutes` working minutes later, that day. */
const answeredAfter = (minutes: number) => {
  const sentAt = new Date('2026-07-14T09:00:00+03:00');
  return { sentAt, firstAnsweredAt: new Date(sentAt.getTime() + minutes * 60_000) };
};

describe('S-34’s median reply time (task 239)', () => {
  it('is not shown below five answered requests', () => {
    const answered = [10, 20, 30, 40].map(answeredAfter);
    expect(MEDIAN_REPLY_SHOWN_FROM).toBe(5);
    expect(medianReply({ channel, answered })).toBeNull();
  });

  it('is the middle value of an odd count, whatever the order', () => {
    expect(medianReply({ channel, answered: [300, 10, 260, 40, 500].map(answeredAfter) })).toBe(260);
  });

  it('is the two middle values’ mean for an even count, rounded to the minute', () => {
    expect(medianReply({ channel, answered: [10, 20, 31, 40, 50, 60].map(answeredAfter) })).toBe(36);
  });

  it('counts working minutes, so a night between sending and answer is not counted', () => {
    // Sent 17:00 Tuesday, answered 10:00 Wednesday: two working hours, not seventeen.
    const overnight = { sentAt: new Date('2026-07-14T17:00:00+03:00'), firstAnsweredAt: new Date('2026-07-15T10:00:00+03:00') };
    expect(medianReply({ channel, answered: Array.from({ length: 5 }, () => overnight) })).toBe(120);
  });
});
