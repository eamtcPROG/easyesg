import {
  BOARD_CLIENT_OUTCOME,
  COMPLETION_STATUS,
  type BoardClient,
  type CompletionStatus,
  type LegalDate,
} from '@easyesg/contracts';
import {
  DEFAULT_PAGE_SIZE,
  STATUS_MEANING,
  toPageSize,
  type IndexPage,
  type PageSize,
  type StatusMeaning,
} from '@easyesg/ui';
import { compareText } from '@/lib/collation';
import { matchesSearch } from '@/lib/search-match';

/**
 * S-42's read model (task 118.3; UC-206, FR-200; `design_spec.md` S-42) — one row per open period of each entity a
 * client's grant covers, flattened from the api's one answer per client, filtered, searched and paged in the address.
 *
 * **Pure, with no `server-only`** (`reports.ts`'s split). **Nothing is computed that the api did not answer**: the days
 * remaining, the completion and the validation state are the api's (FR-165's count, the roll-up's own counts and word),
 * so a row is the answer laid out, never recomputed.
 */

/** One row of the board: a period of an entity of a client. Dates are the api's legal dates, kept as such (NFR-34). */
export interface BoardLine {
  readonly key: string;
  readonly clientOrganizationId: string;
  /** As the api copied it onto the relationship; null where it has none, which the screen words. */
  readonly clientName: string | null;
  readonly entityName: string;
  readonly periodStart: LegalDate;
  readonly periodEnd: LegalDate;
  readonly dueDate: LegalDate | null;
  readonly daysRemaining: number | null;
  readonly completionPercent: number | null;
  readonly validation: CompletionStatus;
}

/** A client named rather than listed: its grant opens no entity, or its read failed and may be retried alone. */
export interface NamedClient {
  readonly clientOrganizationId: string;
  readonly clientName: string | null;
}

/** What the screen draws beside its rows: the clients missing and the clients with nothing granted (182/148). */
export interface BoardShape {
  readonly lines: readonly BoardLine[];
  /** §8.1's partial state: each a client whose own read failed while the others resolved (D-15). */
  readonly missing: readonly NamedClient[];
  /** A client whose grant covers no entity appears with a note and no rows (182/148). */
  readonly nothingGranted: readonly NamedClient[];
  /** Every client the board reads — its *client* facet's options, by name. */
  readonly clients: readonly NamedClient[];
}

/**
 * Soonest due first, an overdue row first of all (S-42, as S-05's attention list orders): ascending days remaining, so a
 * negative count leads; a row with no due date last. Ties by client, entity and period, so the order never moves between
 * renders. The api's export orders the same way (`board-order.ts`).
 */
const compareLines = (left: BoardLine, right: BoardLine): number => {
  if (left.daysRemaining !== right.daysRemaining) {
    if (left.daysRemaining === null) return 1;
    if (right.daysRemaining === null) return -1;
    return left.daysRemaining - right.daysRemaining;
  }
  return (
    compareText(left.clientName ?? '', right.clientName ?? '') ||
    compareText(left.entityName, right.entityName) ||
    left.periodStart.date.localeCompare(right.periodStart.date)
  );
};

const named = (client: BoardClient): NamedClient => ({
  clientOrganizationId: client.clientOrganizationId,
  clientName: client.clientName,
});

/** The api's answer per client, laid out — `retried` holding any client read again alone, which replaces its answer. */
export const boardShape = (input: {
  readonly clients: readonly BoardClient[];
  readonly retried?: Readonly<Record<string, BoardClient>>;
}): BoardShape => {
  const clients = input.clients.map((client) => input.retried?.[client.clientOrganizationId] ?? client);
  const read = clients.filter((client) => client.outcome === BOARD_CLIENT_OUTCOME.READ);
  const lines = read.flatMap((client) =>
    client.rows.map(
      (row): BoardLine => ({
        key: `${client.clientOrganizationId}/${row.periodId}`,
        clientOrganizationId: client.clientOrganizationId,
        clientName: client.clientName,
        entityName: row.entityName,
        periodStart: row.periodStart,
        periodEnd: row.periodEnd,
        dueDate: row.dueDate,
        daysRemaining: row.daysRemaining,
        completionPercent: row.completionPercent,
        validation: row.validation,
      }),
    ),
  );
  return {
    lines: [...lines].sort(compareLines),
    missing: clients.filter((client) => client.outcome !== BOARD_CLIENT_OUTCOME.READ).map(named),
    nothingGranted: read.filter((client) => client.rows.length === 0).map(named),
    clients: clients.map(named).sort((left, right) => compareText(left.clientName ?? '', right.clientName ?? '')),
  };
};

/** What a report's validation state means, as the pill's colour (`design_spec.md` §11.5): under way is amber, never blue. */
export const VALIDATION_MEANING: Readonly<Record<CompletionStatus, StatusMeaning>> = {
  [COMPLETION_STATUS.NOT_STARTED]: STATUS_MEANING.INACTIVE,
  [COMPLETION_STATUS.IN_PROGRESS]: STATUS_MEANING.ATTENTION,
  [COMPLETION_STATUS.COMPLETE]: STATUS_MEANING.DONE,
};

/** The facets' "no filter" member. */
export const BOARD_FILTER_ANY = 'any';

export const BOARD_VALIDATION_FILTERS = [
  BOARD_FILTER_ANY,
  COMPLETION_STATUS.NOT_STARTED,
  COMPLETION_STATUS.IN_PROGRESS,
  COMPLETION_STATUS.COMPLETE,
] as const;

export type BoardValidationFilter = (typeof BOARD_VALIDATION_FILTERS)[number];

/** The *overdue* facet: every row, or the overdue alone. */
export const BOARD_OVERDUE_FILTERS = [BOARD_FILTER_ANY, 'overdue'] as const;

export type BoardOverdueFilter = (typeof BOARD_OVERDUE_FILTERS)[number];

const OVERDUE_ONLY: BoardOverdueFilter = BOARD_OVERDUE_FILTERS[1];

export interface BoardView {
  /** A client's organization id, or `any`. Not checked against the clients: a stale id filters to nothing (`reports.ts`). */
  readonly client: string;
  readonly validation: BoardValidationFilter;
  readonly overdue: BoardOverdueFilter;
  /** §4.7's search over the client's and the entity's names. */
  readonly q: string;
  readonly page: number;
  readonly pageSize: PageSize;
}

export const DEFAULT_BOARD_VIEW: BoardView = {
  client: BOARD_FILTER_ANY,
  validation: BOARD_FILTER_ANY,
  overdue: BOARD_FILTER_ANY,
  q: '',
  page: 1,
  pageSize: DEFAULT_PAGE_SIZE,
};

const oneOf = <T extends string>(values: readonly T[], value: string | undefined): T | undefined =>
  values.find((candidate) => candidate === value);

export const readBoardView = (params: Record<string, string | string[] | undefined>): BoardView => {
  const single = (key: string): string | undefined => {
    const value = params[key];
    return Array.isArray(value) ? value[0] : value;
  };
  const page = Number.parseInt(single('page') ?? '', 10);
  return {
    client: single('client') ?? DEFAULT_BOARD_VIEW.client,
    validation: oneOf(BOARD_VALIDATION_FILTERS, single('validation')) ?? DEFAULT_BOARD_VIEW.validation,
    overdue: oneOf(BOARD_OVERDUE_FILTERS, single('overdue')) ?? DEFAULT_BOARD_VIEW.overdue,
    q: single('q')?.trim() ?? '',
    page: Number.isFinite(page) && page > 0 ? page : DEFAULT_BOARD_VIEW.page,
    pageSize: toPageSize(single('onpage')),
  };
};

export const boardViewQuery = (view: BoardView): string => {
  const params = new URLSearchParams();
  if (view.client !== DEFAULT_BOARD_VIEW.client) params.set('client', view.client);
  if (view.validation !== DEFAULT_BOARD_VIEW.validation) params.set('validation', view.validation);
  if (view.overdue !== DEFAULT_BOARD_VIEW.overdue) params.set('overdue', view.overdue);
  if (view.q !== '') params.set('q', view.q);
  if (view.page !== DEFAULT_BOARD_VIEW.page) params.set('page', String(view.page));
  if (view.pageSize !== DEFAULT_BOARD_VIEW.pageSize) params.set('onpage', String(view.pageSize));
  return params.toString();
};

/** Whether a row is overdue: its due date has passed in its own zone, which the api's negative count says. */
export const isOverdue = (line: BoardLine): boolean => line.daysRemaining !== null && line.daysRemaining < 0;

export const applyBoardView = (input: {
  readonly lines: readonly BoardLine[];
  readonly view: BoardView;
}): IndexPage<BoardLine> => {
  const { lines, view } = input;
  const matched = lines.filter(
    (line) =>
      matchesSearch({ term: view.q, fields: [line.clientName ?? '', line.entityName] }) &&
      (view.client === BOARD_FILTER_ANY || line.clientOrganizationId === view.client) &&
      (view.validation === BOARD_FILTER_ANY || line.validation === view.validation) &&
      (view.overdue !== OVERDUE_ONLY || isOverdue(line)),
  );
  const pages = Math.max(1, Math.ceil(matched.length / view.pageSize));
  const page = Math.min(view.page, pages);
  const from = (page - 1) * view.pageSize;
  return {
    rows: matched.slice(from, from + view.pageSize),
    matched: matched.length,
    total: lines.length,
    page,
    pageSize: view.pageSize,
  };
};
