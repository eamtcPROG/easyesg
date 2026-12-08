import { sumDecimals } from '@api/contracts/types/decimal';
import type { FigureRow, FigureTotal, OfferedColumn, RowFigure } from '../models/portfolio.model';
import { SHARED_REPORT_STATE, type SharedFigure } from '../models/shared-copy.model';
import { inColumnUnit } from './figure-units';

/** A named request of the year, as the table's row needs it — the row less its figures. */
export type SharedRow = Omit<FigureRow, 'figures'>;

/**
 * S-48's table (task 250.2; FR-224 behaviour 1 … 3; `architecture.md` §12.5.6's task-250 row (4), (6) … (8)): per row
 * and column the client's figure, and per column its totals.
 *
 * **A row's figure is every stored row of the element at the column's member, added up** — the positions of a repeating
 * table or a typed axis (per site, per material) together, the default member being the row with no dimension. Each is
 * taken into the column's unit where the conversion is exact; where a report's rows for one column are in units that do
 * not convert into one another, those after the first unit met are left out of its figure — a report states one unit
 * for one figure, and this is the guard for the report that does not, never a reading of two currencies as one.
 *
 * **A total is per unit**, the column's own first (the one most rows hold), and says how many rows hold the figure in
 * that unit, how many of them are drafts and how much comes from them; a column that does not add up has its counts and
 * no sum (row (7)).
 */
export const combineFigures = (input: {
  readonly rows: readonly SharedRow[];
  readonly figures: readonly { readonly requestId: string; readonly figure: SharedFigure }[];
  readonly columns: readonly OfferedColumn[];
}): { readonly rows: readonly FigureRow[]; readonly totals: readonly (readonly FigureTotal[])[] } => {
  const byRequest = new Map<string, SharedFigure[]>();
  for (const { requestId, figure } of input.figures) byRequest.set(requestId, [...(byRequest.get(requestId) ?? []), figure]);

  const rows = input.rows.map((row) => ({
    ...row,
    figures: input.columns.map((column) => figureAt({ figures: byRequest.get(row.requestId) ?? [], column })),
  }));
  const totals = input.columns.map((column, index) => totalsOf({ rows, index, additive: column.additive }));
  return { rows, totals };
};

const figureAt = (input: { readonly figures: readonly SharedFigure[]; readonly column: OfferedColumn }): RowFigure | null => {
  const held = input.figures
    .filter((figure) => figure.elementKey === input.column.element && figure.dimensionKey === input.column.member)
    .sort((a, b) => a.ordinal - b.ordinal);
  if (held.length === 0) return null;

  const converted = held.map((figure) => ({ figure, amount: inColumnUnit({ value: figure.value, unit: figure.unitCode }) }));
  const unit = converted[0].amount.unit;
  const kept = converted.filter(({ amount }) => amount.unit === unit);
  const value = sumDecimals(kept.map(({ amount }) => amount.value));

  const reportedUnits = new Set(kept.map(({ figure }) => figure.unitCode));
  const wasConverted = kept.some(({ figure }) => figure.unitCode !== unit);
  const reported =
    wasConverted && reportedUnits.size === 1
      ? { value: sumDecimals(kept.map(({ figure }) => figure.value)), unit: kept[0].figure.unitCode }
      : null;
  return { value, unit, reported };
};

const totalsOf = (input: {
  readonly rows: readonly FigureRow[];
  readonly index: number;
  readonly additive: boolean;
}): FigureTotal[] => {
  const byUnit = new Map<string | null, { value: string; draft: boolean }[]>();
  for (const row of input.rows) {
    const figure = row.figures[input.index];
    if (figure === null) continue;
    const entry = { value: figure.value, draft: row.figuresFrom === SHARED_REPORT_STATE.DRAFT };
    byUnit.set(figure.unit, [...(byUnit.get(figure.unit) ?? []), entry]);
  }
  return [...byUnit]
    .map(([unit, entries]): FigureTotal => {
      const drafts = entries.filter((entry) => entry.draft);
      return {
        unit,
        value: input.additive ? sumDecimals(entries.map((entry) => entry.value)) : null,
        rows: entries.length,
        draftRows: drafts.length,
        fromDrafts: input.additive ? sumDecimals(drafts.map((entry) => entry.value)) : null,
      };
    })
    .sort((a, b) => b.rows - a.rows || String(a.unit).localeCompare(String(b.unit)));
};
