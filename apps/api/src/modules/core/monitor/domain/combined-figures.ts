import { sumDecimals } from '@api/contracts/types/decimal';
import {
  type FigurePrecision,
  presentedPlaces,
  presentedUnit,
} from '@api/modules/core/disclosure/domain/figure-precision';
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
 * table or a typed axis (per site, per material) together, the default member being the row with no dimension. **A figure
 * stored with no unit is read in its element's one unit first** (`presentedUnit`, the exports' own rule): a worked-out or
 * calculated figure is stored with none, and read as it is stored it would stand apart from the same figure typed. Each
 * is then taken into the column's unit where the conversion is exact; where a report's rows for one column are in units
 * that do not convert into one another, those after the first unit met are left out of its figure — a report states one
 * unit for one figure, and this is the guard for the report that does not, never a reading of two currencies as one.
 *
 * **A total is per unit**, the column's own first (the one most rows hold), and says how many rows hold the figure in
 * that unit, how many of them are drafts and how much comes from them; a column that does not add up has its counts and
 * no sum (row (7)).
 *
 * **Nothing is rounded here**: every sum is exact, and each amount carries the places its surface rounds it to, by the
 * rule the files and S-07 choose them by (task 293; FR-29 behaviour 4) — in the unit it is shown in, which a converted
 * figure's is not the one it was reported in.
 */
export const combineFigures = (input: {
  readonly rows: readonly SharedRow[];
  readonly figures: readonly { readonly requestId: string; readonly figure: SharedFigure }[];
  readonly columns: readonly OfferedColumn[];
  readonly precision: FigurePrecision;
}): { readonly rows: readonly FigureRow[]; readonly totals: readonly (readonly FigureTotal[])[] } => {
  const byRequest = new Map<string, SharedFigure[]>();
  for (const { requestId, figure } of input.figures) byRequest.set(requestId, [...(byRequest.get(requestId) ?? []), figure]);

  const rows = input.rows.map((row) => ({
    ...row,
    figures: input.columns.map((column) => figureAt({ figures: byRequest.get(row.requestId) ?? [], column, precision: input.precision })),
  }));
  const totals = input.columns.map((column, index) => totalsOf({ rows, index, column, precision: input.precision }));
  return { rows, totals };
};

/** The places an amount of a column is rounded to in the unit it is shown in. */
const placesIn = (input: {
  readonly column: OfferedColumn;
  readonly unit: string | null;
  readonly precision: FigurePrecision;
}): number | null =>
  presentedPlaces({
    field: { elementKey: input.column.element, unitCode: input.unit, unitCodes: input.column.unitCodes },
    precision: input.precision,
  });

const figureAt = (input: {
  readonly figures: readonly SharedFigure[];
  readonly column: OfferedColumn;
  readonly precision: FigurePrecision;
}): RowFigure | null => {
  const held = input.figures
    .filter((figure) => figure.elementKey === input.column.element && figure.dimensionKey === input.column.member)
    .sort((a, b) => a.ordinal - b.ordinal);
  if (held.length === 0) return null;

  const converted = held.map((figure) => {
    const stated = { value: figure.value, unit: presentedUnit({ ...figure, unitCodes: input.column.unitCodes }) };
    return { stated, amount: inColumnUnit(stated) };
  });
  const unit = converted[0].amount.unit;
  const kept = converted.filter(({ amount }) => amount.unit === unit);
  const value = sumDecimals(kept.map(({ amount }) => amount.value));

  const reportedUnits = new Set(kept.map(({ stated }) => stated.unit));
  const wasConverted = kept.some(({ stated }) => stated.unit !== unit);
  const reported =
    wasConverted && reportedUnits.size === 1
      ? { value: sumDecimals(kept.map(({ stated }) => stated.value)), unit: kept[0].stated.unit }
      : null;
  return { value, unit, places: placesIn({ ...input, unit }), reported };
};

const totalsOf = (input: {
  readonly rows: readonly FigureRow[];
  readonly index: number;
  readonly column: OfferedColumn;
  readonly precision: FigurePrecision;
}): FigureTotal[] => {
  const { additive } = input.column;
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
        value: additive ? sumDecimals(entries.map((entry) => entry.value)) : null,
        places: placesIn({ ...input, unit }),
        rows: entries.length,
        draftRows: drafts.length,
        fromDrafts: additive ? sumDecimals(drafts.map((entry) => entry.value)) : null,
      };
    })
    .sort((a, b) => b.rows - a.rows || String(a.unit).localeCompare(String(b.unit)));
};
