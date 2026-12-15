import { DEFAULT_PAGE_SIZE } from '@easyesg/ui';
import { describe, expect, it } from 'vitest';
import { REPORT_STATUS, type ListedReport } from '@easyesg/contracts';
import {
  DEFAULT_REPORT_VIEW,
  REPORT_FILTER_ANY,
  REPORT_STATUS_FILTERS,
  REPORT_SORT,
  REPORT_SORT_DIRECTION,
  applyReportView,
  readReportView,
  reportFilterOptions,
  reportViewQuery,
  toReportRows,
  type ReportRow,
} from './reports';

/**
 * S-06's read model (task 32.2.2). Pure, so every branch is here rather than in a browser — which
 * is the whole reason `periods.ts` and `entities.ts` keep the filter, the sort and the page
 * arithmetic out of the component.
 */
const row = (over: Partial<ReportRow> = {}): ReportRow => ({
  id: 'r1',
  entityId: 'e1',
  entityName: 'Brutăria Lina SRL',
  fiscalYear: 2026,
  start: '2026-01-01',
  end: '2026-12-31',
  due: null,
  status: REPORT_STATUS.OPEN,
  scope: 'basic',
  templateVersion: '1.3.0',
  taxonomyVersion: '2026-05-01',
  lastActivityAt: 1_787_000_000_000,
  validation: null,
  archived: false,
  locked: false,
  exported: false,
  migrationAwaiting: false,
  filed: null,
  resumeModule: 'B1',
  ...over,
});

describe('the report view, in the address (UX-4)', () => {
  it('answers the defaults for an empty query', () => {
    expect(readReportView({})).toEqual(DEFAULT_REPORT_VIEW);
  });

  it('round-trips a view through its query string', () => {
    const view = {
      ...DEFAULT_REPORT_VIEW,
      status: REPORT_STATUS.LOCKED,
      entity: 'e9',
      year: '2025',
      sort: REPORT_SORT.ENTITY,
      direction: REPORT_SORT_DIRECTION.ASCENDING,
      page: 3,
    } as const;

    expect(readReportView(Object.fromEntries(new URLSearchParams(reportViewQuery(view))))).toEqual(
      view,
    );
  });

  it('writes nothing for a default view, so the bare path and the default are one address', () => {
    expect(reportViewQuery(DEFAULT_REPORT_VIEW)).toBe('');
  });

  it('ignores a status or sort the vocabulary does not contain', () => {
    const view = readReportView({ status: 'shredded', sort: 'vibes', dir: 'sideways', page: '-2' });
    expect(view).toEqual(DEFAULT_REPORT_VIEW);
  });

  /**
   * **An entity id is NOT validated against anything**, and the distinction matters: a status the
   * vocabulary does not contain is a malformed address, while an entity that no longer has reports
   * is a stale but well-formed one. Coercing the latter to `any` would show the unfiltered list
   * while the filter said otherwise — the silent wrong answer §4.6's filtered empty state exists to
   * replace with a remedy.
   */
  it('keeps an entity filter that matches nothing, rather than silently clearing it', () => {
    expect(readReportView({ entity: 'gone' }).entity).toBe('gone');
    expect(applyReportView({ rows: [row()], view: readReportView({ entity: 'gone' }) })).toMatchObject(
      { matched: 0, total: 1 },
    );
  });

  it('takes the first value when a parameter arrives repeated', () => {
    expect(readReportView({ year: ['2025', '2026'] }).year).toBe('2025');
  });
});

describe('filtering and sorting', () => {
  const rows = [
    row({ id: 'a', entityName: 'Aurora SRL', fiscalYear: 2025, lastActivityAt: 300 }),
    row({ id: 'b', entityName: 'Brutăria Lina SRL', fiscalYear: 2026, lastActivityAt: 100 }),
    row({ id: 'c', entityId: 'e2', entityName: 'Cofetăria Doina SRL', fiscalYear: 2026, lastActivityAt: 200, status: REPORT_STATUS.LOCKED }),
  ];

  it('defaults to newest activity first — the artboard’s own order', () => {
    const page = applyReportView({ rows, view: DEFAULT_REPORT_VIEW });
    expect(page.rows.map((r) => r.id)).toEqual(['a', 'c', 'b']);
  });

  it('sorts by entity name, and reverses', () => {
    const ascending = applyReportView({
      rows,
      view: { ...DEFAULT_REPORT_VIEW, sort: REPORT_SORT.ENTITY, direction: REPORT_SORT_DIRECTION.ASCENDING },
    });
    expect(ascending.rows.map((r) => r.entityName)).toEqual([
      'Aurora SRL',
      'Brutăria Lina SRL',
      'Cofetăria Doina SRL',
    ]);

    const descending = applyReportView({
      rows,
      view: { ...DEFAULT_REPORT_VIEW, sort: REPORT_SORT.ENTITY, direction: REPORT_SORT_DIRECTION.DESCENDING },
    });
    expect(descending.rows.map((r) => r.entityName)).toEqual([
      'Cofetăria Doina SRL',
      'Brutăria Lina SRL',
      'Aurora SRL',
    ]);
  });

  it('ranks work in hand above settled rows when sorting by status', () => {
    const page = applyReportView({
      rows: [row({ id: 'l', status: REPORT_STATUS.LOCKED }), row({ id: 'o', status: REPORT_STATUS.OPEN })],
      view: { ...DEFAULT_REPORT_VIEW, sort: REPORT_SORT.STATUS, direction: REPORT_SORT_DIRECTION.ASCENDING },
    });
    expect(page.rows.map((r) => r.id)).toEqual(['o', 'l']);
  });

  /**
   * **The status filter had no failing state at all**, which the gate review proved by deleting the
   * predicate and watching every test stay green: the "all three filters" case below narrows to one
   * row on entity and year alone, so the third predicate never did any work. Inverting it was
   * caught; *deleting* it was not, and deletion is the regression that actually arrives.
   */
  it('narrows by status alone', () => {
    const page = applyReportView({
      rows,
      view: { ...DEFAULT_REPORT_VIEW, status: REPORT_STATUS.LOCKED },
    });
    expect(page.rows.map((r) => r.id)).toEqual(['c']);
  });

  /** The year comparator's own arm — three separate mutations of it survived the first suite. */
  it('sorts by fiscal year', () => {
    const page = applyReportView({
      rows,
      view: {
        ...DEFAULT_REPORT_VIEW,
        sort: REPORT_SORT.YEAR,
        direction: REPORT_SORT_DIRECTION.ASCENDING,
      },
    });
    expect(page.rows.map((r) => r.fiscalYear)).toEqual([2025, 2026, 2026]);
  });

  it('narrows by all three filters at once', () => {
    const page = applyReportView({
      rows,
      view: { ...DEFAULT_REPORT_VIEW, entity: 'e1', year: '2026', status: REPORT_STATUS.OPEN },
    });
    expect(page.rows.map((r) => r.id)).toEqual(['b']);
  });

  /**
   * **`matched` and `total` are the two empty states**, and this is the assertion that keeps them
   * distinguishable: a filtered-to-nothing list still reports a non-zero total, which is what tells
   * §4.6's shell to offer *clear the filter* rather than to teach what a report is.
   */
  it('reports matched and total separately, which is what tells the two empty states apart', () => {
    const filtered = applyReportView({ rows, view: { ...DEFAULT_REPORT_VIEW, year: '1999' } });
    expect(filtered).toMatchObject({ matched: 0, total: 3 });

    const nothing = applyReportView({ rows: [], view: DEFAULT_REPORT_VIEW });
    expect(nothing).toMatchObject({ matched: 0, total: 0 });
  });

  it('clamps a page past the end rather than showing an empty one', () => {
    const page = applyReportView({ rows, view: { ...DEFAULT_REPORT_VIEW, page: 9 } });
    expect(page.page).toBe(1);
    expect(page.rows).toHaveLength(3);
  });

  it('pages at the view’s size — 25 by default, and the size the reader chose (UX-141, task 203.1)', () => {
    const many = Array.from({ length: 50 + 4 }, (_, index) => row({ id: `r${index}`, lastActivityAt: index }));
    const first = applyReportView({ rows: many, view: DEFAULT_REPORT_VIEW });
    expect(first.rows).toHaveLength(DEFAULT_PAGE_SIZE);
    expect(first.pageSize).toBe(25);
    const fifty = applyReportView({ rows: many, view: { ...DEFAULT_REPORT_VIEW, pageSize: 50 } });
    expect(fifty.rows).toHaveLength(50);
    expect(applyReportView({ rows: many, view: { ...DEFAULT_REPORT_VIEW, pageSize: 50, page: 2 } }).rows).toHaveLength(4);
  });

  // Task 203.2: §4.7's search over the entity's name and the fiscal year.
  it('searches the entity name and the fiscal year, and counts what the search admitted', () => {
    const rows = [row({ id: 'a', entityName: 'Brutăria Lina', fiscalYear: 2025 }), row({ id: 'b', entityName: 'Moara', fiscalYear: 2026 })];
    expect(applyReportView({ rows, view: { ...DEFAULT_REPORT_VIEW, q: 'LINA' } }).rows.map((r) => r.id)).toEqual(['a']);
    const byYear = applyReportView({ rows, view: { ...DEFAULT_REPORT_VIEW, q: '2026' } });
    expect(byYear.rows.map((r) => r.id)).toEqual(['b']);
    expect(byYear.total).toBe(2);
    expect(reportViewQuery({ ...DEFAULT_REPORT_VIEW, q: 'Lina, Chișinău' })).toBe('q=Lina%2C+Chi%C8%99in%C4%83u');
    expect(readReportView({ q: '  Lina  ' }).q).toBe('Lina');
  });

  it('keeps a chosen page size in the address, and writes nothing for the default', () => {
    expect(reportViewQuery({ ...DEFAULT_REPORT_VIEW, pageSize: 100 })).toBe('onpage=100');
    expect(reportViewQuery(DEFAULT_REPORT_VIEW)).toBe('');
    expect(readReportView({ onpage: '50' }).pageSize).toBe(50);
    // An unoffered or hand-edited size is dropped, not refused — the default stands.
    expect(readReportView({ onpage: '-1' }).pageSize).toBe(25);
    expect(readReportView({ onpage: '30' }).pageSize).toBe(25);
  });

  /** Two rows that compare equal must not swap between renders — the tiebreak is the id. */
  it('orders equal rows stably', () => {
    const tied = [row({ id: 'z', lastActivityAt: 1 }), row({ id: 'a', lastActivityAt: 1 })];
    const once = applyReportView({ rows: tied, view: DEFAULT_REPORT_VIEW });
    const twice = applyReportView({ rows: [...tied].reverse(), view: DEFAULT_REPORT_VIEW });
    expect(once.rows.map((r) => r.id)).toEqual(twice.rows.map((r) => r.id));
  });
});

/**
 * **The filter list is hand-written where the tone and rank maps are exhaustive `Record`s**, and the
 * module's docblock claimed the contract held all three. It does not: dropping two members from the
 * array compiles and leaves them permanently unofferable, which the gate review proved. This is the
 * hold the array could not give itself.
 */
describe('the status filter offers the whole vocabulary', () => {
  it('lists every contract status, after the "any" member', () => {
    expect([...REPORT_STATUS_FILTERS].slice(1)).toEqual(Object.values(REPORT_STATUS));
  });

  it('leads with the no-filter member, which the address has to be able to say', () => {
    expect(REPORT_STATUS_FILTERS[0]).toBe(REPORT_FILTER_ANY);
  });
});

describe('the filter’s own options', () => {
  it('offers only entities and years the rows actually contain', () => {
    const options = reportFilterOptions([
      row({ id: 'a', entityId: 'e2', entityName: 'Zorile SRL', fiscalYear: 2024 }),
      row({ id: 'b', entityId: 'e1', entityName: 'Aurora SRL', fiscalYear: 2026 }),
      row({ id: 'c', entityId: 'e1', entityName: 'Aurora SRL', fiscalYear: 2026 }),
    ]);

    // Distinct, named, and alphabetical — a filter is a list to read, not the row order repeated.
    expect(options.entities).toEqual([
      { id: 'e1', name: 'Aurora SRL' },
      { id: 'e2', name: 'Zorile SRL' },
    ]);
    // Newest first, matching how the years are met on the list itself.
    expect(options.years).toEqual([2026, 2024]);
  });

  it('offers nothing for no rows, so the filtered state cannot be reached from an empty list', () => {
    expect(reportFilterOptions([])).toEqual({ entities: [], years: [] });
  });
});

describe('the row from the wire', () => {
  const wire = (over: Partial<ListedReport> = {}): ListedReport => ({
    id: 'r1',
    reportingPeriodId: 'p1',
    scope: 'basic',
    comprehensiveAddedAt: null,
    status: REPORT_STATUS.OPEN,
    locked: false,
    validation: null,
    filing: null,
    exported: false,
    migrationAwaiting: false,
    files: { count: 0, latestExportId: null },
    supersededBy: null,
    templateVersion: '1.3.0',
    taxonomyVersion: '2026-05-01',
    createdAt: 1,
    updatedAt: 2,
    lastActivityAt: 5,
    resumeModule: 'B1',
    subject: {
      reportingEntityId: 'e1',
      entityName: 'Brutăria Lina SRL',
      entityStatus: 'active',
      fiscalYear: 2026,
      periodStart: { date: '2026-01-01', timezone: 'Europe/Chisinau' },
      periodEnd: { date: '2026-12-31', timezone: 'Europe/Chisinau' },
      dueDate: null,
    },
    ...over,
  });

  /**
   * **The dates stay strings.** `new Date('2026-12-31')` is an instant, and read in a zone behind
   * UTC it is the 30th — the wrong fiscal year, which FR-125 makes uncorrectable by editing. This
   * asserts the type as well as the value, because a `Date` here would still render plausibly.
   */
  /**
   * Task 256: the record's own `updatedAt` moves with its scope and status alone, never with an answer, so a column
   * named *last activity* that read it sorted reports by when they were created. The row takes the derived instant.
   */
  it('takes the last activity from the report’s work, never from the record’s own change', () => {
    const [built] = toReportRows([wire({ updatedAt: 2, lastActivityAt: 5 })]);
    expect(built.lastActivityAt).toBe(5);
  });

  it('keeps legal dates as the ISO days they are, never as instants', () => {
    const [built] = toReportRows([wire()]);
    expect(built.start).toBe('2026-01-01');
    expect(built.end).toBe('2026-12-31');
    expect(typeof built.start).toBe('string');
  });

  it('carries the last run’s summary for the completion column, and none where nothing has checked it (task 42.2)', () => {
    const summary = { modulesComplete: 7, modulesCounted: 11, outstanding: 3 };
    expect(toReportRows([wire({ validation: summary })])[0]?.validation).toEqual(summary);
    expect(toReportRows([wire()])[0]?.validation).toBeNull();
  });

  it('carries what decides whether the administrator may delete it — the lock and an export (task 192)', () => {
    expect(toReportRows([wire({ locked: true, exported: true })])[0]).toMatchObject({ locked: true, exported: true });
    expect(toReportRows([wire()])[0]).toMatchObject({ locked: false, exported: false });
  });

  it('carries the module it opens at, and none where the api names none (task 275.4)', () => {
    expect(toReportRows([wire({ resumeModule: 'B8' })])[0]?.resumeModule).toBe('B8');
    expect(toReportRows([wire({ resumeModule: null })])[0]?.resumeModule).toBeNull();
  });

  it('carries the subject the join answers, so no row has to fetch its own name', () => {
    const [built] = toReportRows([wire()]);
    expect(built).toMatchObject({
      entityId: 'e1',
      entityName: 'Brutăria Lina SRL',
      fiscalYear: 2026,
      taxonomyVersion: '2026-05-01',
    });
  });

  it('reads an absent due date as none rather than as a missing field', () => {
    expect(toReportRows([wire()])[0].due).toBeNull();
  });

  describe('a filed row: its day, its files and the latest (task 216)', () => {
    const FILED_ON = { date: '2026-05-19', timezone: 'Europe/Chisinau' };
    const filing = { filedOn: FILED_ON, filedAt: 3, filedBy: { accountId: 'a1', name: 'Ana Rusu' } };
    const files = { count: 2, latestExportId: 'x2' };

    it('carries the mark’s day as the legal date it is, the count of finished files and the latest', () => {
      expect(toReportRows([wire({ status: REPORT_STATUS.FILED, filing, files })])[0]?.filed).toEqual({
        filedOn: FILED_ON,
        files: 2,
        latestExportId: 'x2',
      });
    });

    it('draws nothing of it on a row that is not filed, whatever files it has — those are S-11’s', () => {
      expect(toReportRows([wire({ status: REPORT_STATUS.READY_TO_FILE, files })])[0]?.filed).toBeNull();
      expect(toReportRows([wire({ status: REPORT_STATUS.LOCKED, files })])[0]?.filed).toBeNull();
    });

    it('answers none for a filed status with no mark, rather than a chip with no day', () => {
      expect(toReportRows([wire({ status: REPORT_STATUS.FILED, files })])[0]?.filed).toBeNull();
    });
  });
});
