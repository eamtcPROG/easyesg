import { PROGRESS_STATE } from '../models/portfolio.model';
import { REMINDER_REFUSAL, reminderRefusal } from './reminder';

const NOW = new Date('2026-12-08T10:00:00.000Z');
const hoursAgo = (hours: number) => new Date(NOW.getTime() - hours * 3_600_000);

describe('reminderRefusal (task 251.2; FR-228 behaviour 5)', () => {
  it('admits an overdue request never reminded, or reminded a day ago or more', () => {
    expect(reminderRefusal({ state: PROGRESS_STATE.OVERDUE, remindedAt: null, now: NOW })).toBeNull();
    expect(reminderRefusal({ state: PROGRESS_STATE.OVERDUE, remindedAt: hoursAgo(24), now: NOW })).toBeNull();
  });

  it('refuses a request reminded under a day ago', () => {
    expect(reminderRefusal({ state: PROGRESS_STATE.OVERDUE, remindedAt: hoursAgo(23.99), now: NOW })).toBe(REMINDER_REFUSAL.RECENT);
  });

  it.each([PROGRESS_STATE.AWAITING_ANSWER, PROGRESS_STATE.NOT_STARTED, PROGRESS_STATE.IN_PROGRESS, PROGRESS_STATE.FILED])(
    'refuses a request %s, which is not late',
    (state) => {
      expect(reminderRefusal({ state, remindedAt: null, now: NOW })).toBe(REMINDER_REFUSAL.NOT_OVERDUE);
    },
  );
});
