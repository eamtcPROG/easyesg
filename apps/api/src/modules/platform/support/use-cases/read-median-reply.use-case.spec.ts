import type { SupportChannel } from '../domain/support-channel';
import { ReadMedianReply } from './read-median-reply.use-case';

const channel: SupportChannel = {
  address: 'ajutor@easyesg.md',
  workingDays: [1, 2, 3, 4, 5],
  opensAt: '09:00',
  closesAt: '18:00',
  holidays: [],
  replyWithinHours: 9,
};

describe('S-34’s median reply time, read (task 239)', () => {
  it('asks for the requests first answered since midnight in Chișinău on the window’s first day', async () => {
    const asked: Date[] = [];
    const store = {
      answeredSince: ({ since }: { since: Date }) => {
        asked.push(since);
        return Promise.resolve([]);
      },
    };
    await new ReadMedianReply(store).execute({ channel, today: '2026-12-02' });
    // Today and the 29 before: 3 November, in winter (EET, +02:00).
    expect(asked.map((since) => since.toISOString())).toEqual([new Date('2026-11-03T00:00:00+02:00').toISOString()]);
  });

  it('answers the median of what it read, or null below five', async () => {
    const sentAt = new Date('2026-11-24T09:00:00+02:00');
    const answered = (minutes: number) => ({ sentAt, firstAnsweredAt: new Date(sentAt.getTime() + minutes * 60_000) });
    const read = (rows: ReturnType<typeof answered>[]) =>
      new ReadMedianReply({ answeredSince: () => Promise.resolve(rows) }).execute({ channel, today: '2026-12-02' });

    await expect(read([60, 120, 180, 240].map(answered))).resolves.toBeNull();
    await expect(read([60, 120, 180, 240, 260].map(answered))).resolves.toBe(180);
  });
});
