import type { ProgressEntry, ProgressState } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PROGRESS_VIEW,
  STATE_FILTERS,
  applyProgressView,
  mayOpenReport,
  progressViewQuery,
  readProgressView,
} from './progress-board';

const entry = (id: string, clientName: string, state: ProgressState, namedAt: number | null = 1): ProgressEntry => ({
  request: {
    id,
    relationshipId: `rel-${id}`,
    clientOrganizationId: `org-${id}`,
    clientName,
    fiscalYear: 2026,
    scope: 'basic',
    dueDate: { date: '2027-04-30', timezone: 'Europe/Chisinau' },
    requestedAt: 0,
    namedAt,
  },
  state,
  completionPercent: null,
  figuresFrom: null,
  filedOn: null,
  remindedAt: null,
  remindable: false,
});

describe('S-47’s view (task 250.1)', () => {
  it('offers *any* and the five states, in the board’s order', () => {
    expect(STATE_FILTERS).toEqual(['any', 'awaiting_answer', 'not_started', 'in_progress', 'filed', 'overdue']);
  });

  it('reads the view from the address, an unknown state reading as none', () => {
    expect(readProgressView({})).toEqual(DEFAULT_PROGRESS_VIEW);
    expect(readProgressView({ state: 'overdue', q: ' Livada ', page: '2', onpage: '100' })).toEqual({
      state: 'overdue',
      q: 'Livada',
      page: 2,
      pageSize: 100,
    });
    expect(readProgressView({ state: 'late', page: '0' })).toEqual(DEFAULT_PROGRESS_VIEW);
  });

  it('writes the bare path for the default view and only what differs otherwise', () => {
    expect(progressViewQuery(DEFAULT_PROGRESS_VIEW)).toBe('');
    expect(progressViewQuery({ ...DEFAULT_PROGRESS_VIEW, state: 'filed', q: 'Moara', page: 3 })).toBe(
      'state=filed&q=Moara&page=3',
    );
  });

  it('filters by state and the client’s name, keeping the api’s order and counting what matched', () => {
    const entries = [
      entry('a', 'Livada de Aur', 'overdue'),
      entry('b', 'Moara Veche', 'in_progress'),
      entry('c', 'Livada Nouă', 'in_progress'),
    ];
    const inProgress = applyProgressView({ entries, view: { ...DEFAULT_PROGRESS_VIEW, state: 'in_progress' } });
    expect(inProgress.rows.map((row) => row.request.id)).toEqual(['b', 'c']);
    const searched = applyProgressView({ entries, view: { ...DEFAULT_PROGRESS_VIEW, q: 'livada' } });
    expect(searched).toMatchObject({ matched: 2, total: 3 });
    expect(searched.rows.map((row) => row.request.id)).toEqual(['a', 'c']);
  });

  it('keeps a page past the last one on the last', () => {
    const entries = [entry('a', 'A', 'filed'), entry('b', 'B', 'filed')];
    expect(applyProgressView({ entries, view: { ...DEFAULT_PROGRESS_VIEW, page: 9 } }).page).toBe(1);
  });

  it('opens a report only once the company has named one (FR-225)', () => {
    expect(mayOpenReport(entry('a', 'A', 'awaiting_answer', null))).toBe(false);
    expect(mayOpenReport(entry('b', 'B', 'not_started', 5))).toBe(true);
  });
});
