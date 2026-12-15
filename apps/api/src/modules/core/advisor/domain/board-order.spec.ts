import type { BoardClient, BoardRow } from '../models/board.model';
import { boardOrder } from './board-order';

const zone = 'Europe/Chisinau';
const row = (entityName: string, daysRemaining: number | null, start = '2026-01-01'): BoardRow => ({
  entityId: entityName,
  entityName,
  periodId: `${entityName}-${start}`,
  fiscalYear: 2026,
  periodStart: { date: start, timezone: zone },
  periodEnd: { date: '2026-12-31', timezone: zone },
  dueDate: daysRemaining === null ? null : { date: '2026-12-10', timezone: zone },
  daysRemaining,
  completionPercent: null,
  validation: 'not_started',
});
const client = (clientName: string, rows: BoardRow[]): BoardClient => ({
  relationshipId: clientName,
  clientOrganizationId: clientName,
  clientName,
  outcome: 'read',
  rows,
});

describe('boardOrder', () => {
  it('puts the overdue first, then the soonest due, and no due date last', () => {
    const ordered = boardOrder([
      client('Beta', [row('b1', 12), row('b2', null)]),
      client('Alfa', [row('a1', -3), row('a2', 0)]),
    ]);
    expect(ordered.map(({ row: r }) => r.entityName)).toEqual(['a1', 'a2', 'b1', 'b2']);
  });

  it('breaks a tie by client, entity and period start', () => {
    const ordered = boardOrder([
      client('Țară', [row('z', 5)]),
      client('Alfa', [row('m', 5, '2027-01-01'), row('m', 5, '2026-01-01'), row('c', 5)]),
    ]);
    expect(ordered.map(({ clientName, row: r }) => `${clientName}/${r.entityName}/${r.periodStart.date}`)).toEqual([
      'Alfa/c/2026-01-01',
      'Alfa/m/2026-01-01',
      'Alfa/m/2027-01-01',
      'Țară/z/2026-01-01',
    ]);
  });

  it('carries no client whose rows are none', () => {
    expect(boardOrder([client('Gol', [])])).toEqual([]);
  });
});
