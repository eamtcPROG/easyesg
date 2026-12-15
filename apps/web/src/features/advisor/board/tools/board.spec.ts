import { BOARD_CLIENT_OUTCOME, COMPLETION_STATUS, type BoardClient, type BoardRow } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { DEFAULT_BOARD_VIEW, applyBoardView, boardShape, boardViewQuery, readBoardView } from './board';

/** S-42's read model (task 118.3): the api's answer per client, laid out, ordered and filtered. */
const zone = 'Europe/Chisinau';
const row = (over: Partial<BoardRow> = {}): BoardRow => ({
  entityId: 'e1',
  entityName: 'Brutăria Lina SRL',
  periodId: 'p1',
  fiscalYear: 2026,
  periodStart: { date: '2026-01-01', timezone: zone },
  periodEnd: { date: '2026-12-31', timezone: zone },
  dueDate: { date: '2027-04-30', timezone: zone },
  daysRemaining: 10,
  completionPercent: 50,
  validation: COMPLETION_STATUS.IN_PROGRESS,
  ...over,
});
const client = (over: Partial<BoardClient> = {}): BoardClient => ({
  relationshipId: 'rel-1',
  clientOrganizationId: 'client-1',
  clientName: 'Brutăria Lina SRL',
  outcome: BOARD_CLIENT_OUTCOME.READ,
  rows: [row()],
  ...over,
});

describe('boardShape', () => {
  it('puts an overdue row first, then the soonest due, and a row with no due date last', () => {
    const shape = boardShape({
      clients: [
        client({ rows: [row({ periodId: 'later', daysRemaining: 30 }), row({ periodId: 'none', daysRemaining: null, dueDate: null })] }),
        client({ clientOrganizationId: 'client-2', clientName: 'Atelier SRL', rows: [row({ periodId: 'late', daysRemaining: -3 })] }),
      ],
    });
    expect(shape.lines.map((line) => line.key)).toEqual(['client-2/late', 'client-1/later', 'client-1/none']);
  });

  it('names a client whose read failed and one whose grant opens nothing, listing no rows for either', () => {
    const shape = boardShape({
      clients: [
        client({ clientOrganizationId: 'down', clientName: 'Căzut SRL', outcome: BOARD_CLIENT_OUTCOME.UNAVAILABLE, rows: [] }),
        client({ clientOrganizationId: 'quiet', clientName: 'Liniștit SRL', rows: [] }),
      ],
    });
    expect(shape.lines).toEqual([]);
    expect(shape.missing.map((named) => named.clientOrganizationId)).toEqual(['down']);
    expect(shape.nothingGranted.map((named) => named.clientOrganizationId)).toEqual(['quiet']);
  });

  it('replaces a client’s answer with its retry, alone', () => {
    const shape = boardShape({
      clients: [client({ outcome: BOARD_CLIENT_OUTCOME.UNAVAILABLE, rows: [] })],
      retried: { 'client-1': client() },
    });
    expect(shape.missing).toEqual([]);
    expect(shape.lines).toHaveLength(1);
  });

  it('carries no counts and no finding onto a row', () => {
    const [line] = boardShape({ clients: [client()] }).lines;
    expect(Object.keys(line).sort()).toEqual(
      [
        'clientName',
        'clientOrganizationId',
        'completionPercent',
        'daysRemaining',
        'dueDate',
        'entityName',
        'key',
        'periodEnd',
        'periodStart',
        'validation',
      ].sort(),
    );
  });
});

describe('the board’s view', () => {
  const lines = boardShape({
    clients: [
      client({ rows: [row({ periodId: 'a', daysRemaining: -1 }), row({ periodId: 'b', validation: COMPLETION_STATUS.COMPLETE })] }),
      client({ clientOrganizationId: 'client-2', clientName: 'Moara SRL', rows: [row({ periodId: 'c', entityName: 'Filiala Nord' })] }),
    ],
  }).lines;

  it('round-trips through the address, the default being the bare path', () => {
    expect(readBoardView({})).toEqual(DEFAULT_BOARD_VIEW);
    const view = readBoardView({ client: 'client-2', validation: 'complete', overdue: 'overdue', q: 'nord', onpage: '100' });
    expect(readBoardView(Object.fromEntries(new URLSearchParams(boardViewQuery(view))))).toEqual(view);
  });

  it('filters by client, by validation state and to the overdue', () => {
    const keys = (view: Partial<typeof DEFAULT_BOARD_VIEW>) =>
      applyBoardView({ lines, view: { ...DEFAULT_BOARD_VIEW, ...view } }).rows.map((line) => line.key);
    expect(keys({ client: 'client-2' })).toEqual(['client-2/c']);
    expect(keys({ validation: COMPLETION_STATUS.COMPLETE })).toEqual(['client-1/b']);
    expect(keys({ overdue: 'overdue' })).toEqual(['client-1/a']);
  });

  it('searches the client’s and the entity’s names', () => {
    const page = applyBoardView({ lines, view: { ...DEFAULT_BOARD_VIEW, q: 'filiala' } });
    expect(page.rows.map((line) => line.key)).toEqual(['client-2/c']);
    expect(page).toMatchObject({ matched: 1, total: 3 });
  });
});
