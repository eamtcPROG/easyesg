import type { NotificationItem as Notice } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { NAMED_DAY } from '@/lib/legal-date';
import { noticesByDay } from './notice-days';

const ZONE = 'Europe/Chisinau';

const received = (id: string, at: string): Notice => ({
  id,
  categoryKey: 'reporting.report_update',
  deepLink: '/reports',
  receivedAt: Date.parse(at),
  readAt: null,
});

const shape = (days: ReturnType<typeof noticesByDay>) =>
  days.map((day) => [day.date, day.kind, day.notices.map((notice) => notice.id)]);

describe('noticesByDay (S-26, task 289)', () => {
  const now = new Date('2026-12-21T10:00:00Z');

  it('groups a page by the day each notice arrived, keeping the page’s order', () => {
    const notices = [
      received('a', '2026-12-21T08:00:00Z'),
      received('b', '2026-12-21T06:00:00Z'),
      received('c', '2026-12-20T09:00:00Z'),
      received('d', '2026-12-02T09:00:00Z'),
    ];
    expect(shape(noticesByDay({ notices, now, timeZone: ZONE }))).toEqual([
      ['2026-12-21', NAMED_DAY.TODAY, ['a', 'b']],
      ['2026-12-20', NAMED_DAY.YESTERDAY, ['c']],
      ['2026-12-02', NAMED_DAY.EARLIER, ['d']],
    ]);
    expect(shape(noticesByDay({ notices: notices.toReversed(), now, timeZone: ZONE })).map(([date]) => date)).toEqual([
      '2026-12-02',
      '2026-12-20',
      '2026-12-21',
    ]);
  });

  it('puts a notice of half past midnight in Chișinău on that day, not on the one still running in UTC', () => {
    const notices = [received('a', '2026-12-20T22:30:00Z'), received('b', '2026-12-20T21:30:00Z')];
    expect(shape(noticesByDay({ notices, now, timeZone: ZONE }))).toEqual([
      ['2026-12-21', NAMED_DAY.TODAY, ['a']],
      ['2026-12-20', NAMED_DAY.YESTERDAY, ['b']],
    ]);
  });

  it('counts yesterday across a month’s end and across the clock change', () => {
    const across = noticesByDay({
      notices: [received('a', '2027-02-28T10:00:00Z')],
      now: new Date('2027-03-01T10:00:00Z'),
      timeZone: ZONE,
    });
    expect(across[0]?.kind).toBe(NAMED_DAY.YESTERDAY);
    const change = noticesByDay({
      notices: [received('a', '2026-10-25T00:30:00Z')],
      now: new Date('2026-10-26T06:00:00Z'),
      timeZone: ZONE,
    });
    expect(change[0]?.kind).toBe(NAMED_DAY.YESTERDAY);
  });

  it('draws no day for a page with nothing on it', () => {
    expect(noticesByDay({ notices: [], now, timeZone: ZONE })).toEqual([]);
  });
});
