import type { ClientPeriod } from '../models/board.model';
import { boardRow } from './board-row';

const zone = 'Europe/Chisinau';
const period = (overrides: Partial<ClientPeriod> = {}): ClientPeriod => ({
  entityId: 'e1',
  entityName: 'Brutăria',
  periodId: 'p1',
  fiscalYear: 2026,
  periodStart: { date: '2026-01-01', timezone: zone },
  periodEnd: { date: '2026-12-31', timezone: zone },
  dueDate: { date: '2026-12-10', timezone: zone },
  counts: { resolved: 6, reasoned: 1, outstanding: 2 },
  ...overrides,
});
// 3 December 2026, 23:30 in Chișinău — still the 3rd there, already the 3rd in UTC too.
const now = new Date('2026-12-03T21:30:00Z');

describe('boardRow', () => {
  it('counts the days to the due date in its own zone', () => {
    expect(boardRow({ period: period(), now }).daysRemaining).toBe(7);
  });

  it('reads a due date that is today there as 0, and a past one as negative', () => {
    expect(boardRow({ period: period({ dueDate: { date: '2026-12-03', timezone: zone } }), now }).daysRemaining).toBe(0);
    expect(boardRow({ period: period({ dueDate: { date: '2026-11-30', timezone: zone } }), now }).daysRemaining).toBe(-3);
  });

  it('has no days remaining with no due date', () => {
    expect(boardRow({ period: period({ dueDate: null }), now }).daysRemaining).toBeNull();
  });

  it('derives completion as resolved and reasoned over all, rounded down', () => {
    // 7 of 9 is 77.7…
    expect(boardRow({ period: period(), now }).completionPercent).toBe(77);
  });

  it('never reads 100 while anything is outstanding', () => {
    const row = boardRow({ period: period({ counts: { resolved: 999, reasoned: 0, outstanding: 1 } }), now });
    expect(row.completionPercent).toBe(99);
    expect(row.validation).toBe('in_progress');
  });

  it('reads the roll-up status: complete, in progress, not started', () => {
    expect(boardRow({ period: period({ counts: { resolved: 3, reasoned: 1, outstanding: 0 } }), now }).validation).toBe(
      'complete',
    );
    expect(boardRow({ period: period(), now }).validation).toBe('in_progress');
    expect(boardRow({ period: period({ counts: { resolved: 0, reasoned: 0, outstanding: 4 } }), now }).validation).toBe(
      'not_started',
    );
  });

  it('reads a period with no roll-up as not started, with no percentage', () => {
    const row = boardRow({ period: period({ counts: null }), now });
    expect(row.completionPercent).toBeNull();
    expect(row.validation).toBe('not_started');
  });

  it('reads an empty roll-up as 0 %', () => {
    expect(boardRow({ period: period({ counts: { resolved: 0, reasoned: 0, outstanding: 0 } }), now }).completionPercent).toBe(0);
  });

  it('carries no counts onto the row', () => {
    expect(boardRow({ period: period(), now })).not.toHaveProperty('counts');
  });
});
