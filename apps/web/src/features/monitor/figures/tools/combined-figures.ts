import {
  SHARED_REPORT_STATE,
  type CombinedFigures,
  type FigureColumn,
  type FigureRow,
  type FigureTotal,
  type SharedReportState,
} from '@easyesg/contracts';
import {
  DEFAULT_PAGE_SIZE,
  SORT_DIRECTION,
  toPageSize,
  type DataTableSort,
  type IndexPage,
  type PageSize,
} from '@easyesg/ui';

/**
 * S-48's read model (task 250.2; FR-224; `design_spec.md` §5.1's S-48 row): the year, the columns, the figures' source
 * and the search, which the api reads, and the order and the page, which the browser keeps — all in the address (UX-4).
 * **Pure, with no `server-only`**, so each rule is a unit spec.
 *
 * **What the api filters, the export filters too**: the year, the columns, the source and the client's name travel to
 * `GET /monitor/figures` and to its export alike (`figuresApiQuery`), so the workbook is the table on the screen, its
 * totals included (`architecture.md` §12.5.6's task-250 row (9)). The order, the page and which of the two views is
 * open are the screen's alone, so the workbook is the same from either.
 */

/**
 * S-48's two views of the one read (task 293; `design_spec.md` S-48): a row per client, and the totals across them. Each
 * is its own address, keeping everything else the view holds.
 */
export const FIGURES_TAB = { CLIENTS: 'clients', TOTALS: 'totals' } as const;

export type FiguresTab = (typeof FIGURES_TAB)[keyof typeof FIGURES_TAB];

/** The figures' source facet: any, or only drafts, or only filed reports. */
export const FROM_FILTER_ANY = 'any' as const;

export type FromFilter = typeof FROM_FILTER_ANY | SharedReportState;

export const FROM_FILTERS: readonly FromFilter[] = [FROM_FILTER_ANY, ...Object.values(SHARED_REPORT_STATE)];

/** The order's column for the client's name — a word no element key can be, the taxonomy's keys being PascalCase. */
export const CLIENT_SORT = 'client' as const;

/** The separator the api reads a column list with (`FiguresQueryDto`), the `elements` precedent. */
const COLUMN_SEPARATOR = ',';

export interface FiguresView {
  readonly tab: FiguresTab;
  /** The year asked, or `null` for the api's default — the latest year a report is shared for. */
  readonly year: number | null;
  /** The columns asked by key, or `null` for the api's seven defaults. */
  readonly columns: readonly string[] | null;
  readonly from: FromFilter;
  /** §4.7's search over the client's name, `?q=`, `''` for none. */
  readonly q: string;
  readonly sort: DataTableSort<string>;
  readonly page: number;
  readonly pageSize: PageSize;
}

export const DEFAULT_FIGURES_VIEW: FiguresView = {
  tab: FIGURES_TAB.CLIENTS,
  year: null,
  columns: null,
  from: FROM_FILTER_ANY,
  q: '',
  sort: { column: CLIENT_SORT, direction: SORT_DIRECTION.ASCENDING },
  page: 1,
  pageSize: DEFAULT_PAGE_SIZE,
};

/** The view held in the address. Untrusted like every parameter: what cannot be read reads as the default. */
export const readFiguresView = (params: Record<string, string | string[] | undefined>): FiguresView => {
  const single = (key: string): string | undefined => {
    const value = params[key];
    return Array.isArray(value) ? value[0] : value;
  };
  const year = single('year');
  const columns = single('columns');
  const page = Number.parseInt(single('page') ?? '', 10);
  const direction = single('dir') === SORT_DIRECTION.DESCENDING ? SORT_DIRECTION.DESCENDING : SORT_DIRECTION.ASCENDING;
  const sortColumn = single('sort')?.trim();
  return {
    tab: single('view') === FIGURES_TAB.TOTALS ? FIGURES_TAB.TOTALS : DEFAULT_FIGURES_VIEW.tab,
    year: year !== undefined && /^\d{4}$/u.test(year) ? Number(year) : null,
    columns:
      columns === undefined
        ? null
        : columns
            .split(COLUMN_SEPARATOR)
            .map((key) => key.trim())
            .filter((key) => key !== ''),
    from: FROM_FILTERS.find((filter) => filter === single('from')) ?? DEFAULT_FIGURES_VIEW.from,
    q: single('q')?.trim() ?? '',
    sort: { column: sortColumn === undefined || sortColumn === '' ? CLIENT_SORT : sortColumn, direction },
    page: Number.isFinite(page) && page > 0 ? page : DEFAULT_FIGURES_VIEW.page,
    pageSize: toPageSize(single('onpage')),
  };
};

/** What the api reads — the year, the columns, the source and the search — as a query string, the default omitted. */
export const figuresApiQuery = (view: FiguresView): string => {
  const params = new URLSearchParams();
  if (view.year !== null) params.set('year', String(view.year));
  if (view.columns !== null) params.set('columns', view.columns.join(COLUMN_SEPARATOR));
  if (view.from !== FROM_FILTER_ANY) params.set('from', view.from);
  if (view.q !== '') params.set('q', view.q);
  return params.toString();
};

/** The whole view as the address holds it, omitting whatever equals the default. */
export const figuresViewQuery = (view: FiguresView): string => {
  const params = new URLSearchParams(figuresApiQuery(view));
  if (view.tab !== DEFAULT_FIGURES_VIEW.tab) params.set('view', view.tab);
  if (view.sort.column !== CLIENT_SORT || view.sort.direction !== SORT_DIRECTION.ASCENDING) {
    params.set('sort', view.sort.column);
    params.set('dir', view.sort.direction);
  }
  if (view.page !== DEFAULT_FIGURES_VIEW.page) params.set('page', String(view.page));
  if (view.pageSize !== DEFAULT_FIGURES_VIEW.pageSize) params.set('onpage', String(view.pageSize));
  return params.toString();
};

/** The table's workbook, through the token-attaching pass-through, for the view on the screen (FR-227). */
export const figuresExportPath = (view: FiguresView): string => {
  const query = figuresApiQuery(view);
  return query === '' ? FIGURES_EXPORT_PATH : `${FIGURES_EXPORT_PATH}?${query}`;
};

const FIGURES_EXPORT_PATH = '/api/v1/monitor/figures/export';
export const FIGURES_EXPORT_NAME = 'easyesg-combined-figures.xlsx';

/**
 * The columns once one is added or removed — read from the columns the api answered, so the first change writes the
 * defaults out with it — in the order the standard offers them, the default member first.
 */
export const columnsWith = (input: {
  readonly shown: readonly FigureColumn[];
  readonly offered: readonly FigureColumn[];
  readonly key: string;
  readonly on: boolean;
}): readonly string[] => {
  const keys = new Set(input.shown.map((column) => column.key));
  if (input.on) keys.add(input.key);
  else keys.delete(input.key);
  return input.offered.filter((column) => keys.has(column.key)).map((column) => column.key);
};

const DECIMAL_TEXT = /^(-)?(\d+)(?:\.(\d+))?$/u;

/**
 * Two decimals as the api serves them, compared exactly — never through a float, which would order `0.1 + 0.2` places
 * wrongly past fifteen digits. Text that is not a decimal orders after every decimal.
 */
export const compareDecimalText = (left: string, right: string): number => {
  const a = DECIMAL_TEXT.exec(left);
  const b = DECIMAL_TEXT.exec(right);
  if (a === null || b === null) return (a === null ? 1 : 0) - (b === null ? 1 : 0);
  // The first group is the minus or nothing; a negative zero is zero.
  const sign = (match: RegExpExecArray): number => (match[1] !== undefined && /[1-9]/u.test(match[0]) ? -1 : 1);
  if (sign(a) !== sign(b)) return Math.sign(sign(a) - sign(b));
  const whole = (match: RegExpExecArray): string => match[2].replace(/^0+(?=\d)/u, '');
  const fraction = (match: RegExpExecArray): string => match[3] ?? '';
  const [wa, wb] = [whole(a), whole(b)];
  let magnitude = wa.length - wb.length;
  if (magnitude === 0) magnitude = wa < wb ? -1 : wa > wb ? 1 : 0;
  if (magnitude === 0) {
    const width = Math.max(fraction(a).length, fraction(b).length);
    const [fa, fb] = [fraction(a).padEnd(width, '0'), fraction(b).padEnd(width, '0')];
    magnitude = fa < fb ? -1 : fa > fb ? 1 : 0;
  }
  return Math.sign(magnitude) * sign(a);
};

const byClient = (a: FigureRow, b: FigureRow): number => a.clientName.localeCompare(b.clientName);

/**
 * The rows in the view's order: by the client's name, or by a column's figure either way, **a row holding none last
 * whichever way**, ties by the client's name. Figures in different units order by their amount alone — the column's own
 * unit is what most rows hold, and the totals beneath keep the units apart. A column the address names that is not
 * shown orders by the client's name.
 */
export const sortFigureRows = (input: {
  readonly rows: readonly FigureRow[];
  readonly columns: readonly FigureColumn[];
  readonly sort: DataTableSort<string>;
}): readonly FigureRow[] => {
  const descending: boolean = input.sort.direction === SORT_DIRECTION.DESCENDING;
  const index = input.columns.findIndex((column) => column.key === input.sort.column);
  return [...input.rows].sort((a, b) => {
    if (index < 0) return descending ? byClient(b, a) : byClient(a, b);
    const [fa, fb] = [a.figures[index] ?? null, b.figures[index] ?? null];
    if (fa === null || fb === null) return (fa === null ? 1 : 0) - (fb === null ? 1 : 0) || byClient(a, b);
    const order = compareDecimalText(fa.value, fb.value);
    return (descending ? -order : order) || byClient(a, b);
  });
};

/** A column's name as the header and the totals say it: the figure, and its member after it where it has one. */
export const columnName = (column: FigureColumn): string =>
  column.memberLabel === null ? column.label : `${column.label} — ${column.memberLabel}`;

/** One line of S-48's totals: a column's sum in one unit, under the column's name. */
export interface TotalLine extends FigureTotal {
  readonly key: string;
  readonly figure: string;
  readonly kind: FigureColumn['kind'];
}

/** The totals as their table lists them: the columns in the order shown, a line for each unit a column holds. */
export const totalLines = (figures: CombinedFigures): readonly TotalLine[] =>
  figures.columns.flatMap((column, index) =>
    (figures.totals[index] ?? []).map((total) => ({
      key: `${column.key}/${total.unit ?? ''}`,
      figure: columnName(column),
      kind: column.kind,
      ...total,
    })),
  );

/**
 * The unit a column's figures all hold — `null` for none — or `undefined` where they hold several (row (6)). **The
 * column's own while no row holds a figure**, so an empty column still says what it counts in.
 */
export const columnUnit = (input: {
  readonly column: FigureColumn;
  readonly rows: readonly FigureRow[];
  readonly index: number;
}): string | null | undefined => {
  const units = new Set(input.rows.flatMap((row) => (row.figures[input.index] ? [row.figures[input.index]?.unit ?? null] : [])));
  if (units.size === 0) return input.column.unit;
  return units.size > 1 ? undefined : ([...units][0] ?? null);
};

/** The page the table shows: every row of the year the api answered, ordered, then cut. */
export const applyFiguresView = (input: {
  readonly figures: CombinedFigures;
  readonly view: FiguresView;
}): IndexPage<FigureRow> => {
  const { figures, view } = input;
  const sorted = sortFigureRows({ rows: figures.rows, columns: figures.columns, sort: view.sort });
  const pages = Math.max(1, Math.ceil(sorted.length / view.pageSize));
  const page = Math.min(view.page, pages);
  const from = (page - 1) * view.pageSize;
  return {
    rows: sorted.slice(from, from + view.pageSize),
    matched: sorted.length,
    // The api filtered before answering, so what it left out is not counted here; what the shell needs from `total` is
    // whether anything is shared at all — first use where no year holds a report, *nothing matches* otherwise.
    total: figures.years.length === 0 ? 0 : Math.max(sorted.length, 1),
    page,
    pageSize: view.pageSize,
  };
};
