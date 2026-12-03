import type { BoardClient, BoardRow } from '../models/board.model';

/** A board row beside the client it is read from — the board flattened, as S-42 lists it and the workbook writes it. */
export interface ClientBoardRow {
  readonly clientName: string | null;
  readonly row: BoardRow;
}

const byName = (left: string | null, right: string | null): number => (left ?? '').localeCompare(right ?? '');

/**
 * The board's default order (task 118.3; S-42, *soonest due first*): fewest days remaining first, so an overdue period
 * — negative days — leads; a period with no due date last; then by client, entity and period start, so the order is
 * total and the same rows always read the same.
 */
export const boardOrder = (clients: readonly BoardClient[]): readonly ClientBoardRow[] =>
  clients
    .flatMap((client) => client.rows.map((row) => ({ clientName: client.clientName, row })))
    .sort(
      (left, right) =>
        (left.row.daysRemaining ?? Number.POSITIVE_INFINITY) - (right.row.daysRemaining ?? Number.POSITIVE_INFINITY) ||
        byName(left.clientName, right.clientName) ||
        byName(left.row.entityName, right.row.entityName) ||
        left.row.periodStart.date.localeCompare(right.row.periodStart.date),
    );
