'use client';

import type { AccountMembership } from '@easyesg/contracts';
import { COLUMN_SIZE, toPageSize, VersionPinIndicator, VersionPins } from '@easyesg/ui';
import type { DataTableColumn } from '@easyesg/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { useCallback, useMemo, useTransition } from 'react';
import { IndexView } from '@/shared/index-view';
import { ListSearch } from '@/shared/list-search';
import { useRouter } from '@/i18n/navigation';
import { dateRange } from '@/lib/date-range';
import { calendarDayOf } from '@/lib/legal-date';
import { ROUTES, withQuery } from '@/lib/routes';
import {
  REPORT_FILTER_ANY,
  REPORT_SORT,
  reportViewQuery,
  type ReportFilterOptions,
  type ReportPage,
  type ReportRow,
  type ReportSort,
  type ReportView,
} from '../../tools/reports';
import { REPORTS_MESSAGES } from '../../../shared/reports-messages';
import styles from '../shared/reports.module.css';
import { ReportsFirstUse } from '../states/reports-first-use';
import { ReportsNoMatch } from '../states/reports-no-match';
import { ReportRowActions } from './report-row-actions';
import { ReportState } from './report-state';
import { ReportsToolbar } from './reports-toolbar';

/**
 * S-06's list, as an instance of the Index archetype (§4.6) — UC-17, FR-25 — drawn as the design review's list card
 * since task 288: the toolbar above, six columns in the card, the pager in its foot.
 *
 * `PeriodsList`'s shape: everything that is not about *this* screen is `IndexShell` and the app's
 * `IndexView` binding, and the only state is the view, which lives in the address (UX-4).
 *
 * **Facts that are read together share a column** — an entity and how much of the standard its report covers, a year and
 * its dates, a state and its completion — so the row is six things to look at rather than nine. **Opening the report is
 * what every row can do**, and since task 288 it is the row's one labelled control, for every reader; the ⋯ beside it
 * holds what only some may do (`ReportRowActions`).
 *
 * **The membership arrives whole, and each part asks it its own question** (FR-25: *"a view-only member sees the same
 * entries and no edit affordances"*): the rows are every member's, the toolbar's *new report* and the first-use
 * state's step are a writer's, and the ⋯ is whoever's may delete or download.
 */

/** Columns that are not sort dimensions, declared rather than written as a union — the
 *  convention's own reason: a hand-written union has no runtime value, so a typo makes a second
 *  column instead of failing. */
const REPORT_COLUMN = { PIN: 'pin', ACTIONS: 'actions' } as const;

export type ReportColumnKey = ReportSort | (typeof REPORT_COLUMN)[keyof typeof REPORT_COLUMN];

export interface ReportsListProps {
  readonly page: ReportPage;
  readonly view: ReportView;
  /** What the entity and year facets offer, read off the rows by the section. */
  readonly options: ReportFilterOptions;
  readonly membership: AccountMembership | null;
}

export function ReportsList({ page, view, options, membership }: ReportsListProps) {
  const t = useTranslations(REPORTS_MESSAGES);
  const format = useFormatter();
  const router = useRouter();
  const [, startNavigation] = useTransition();

  const setView = useCallback(
    (next: Partial<ReportView>) => {
      // Any filter or sort change resets the page: staying on page 3 of a list that has become one
      // page long shows nothing and reads as "no matches", which is a different screen.
      const resetsPage = next.page === undefined;
      const query = reportViewQuery({ ...view, ...next, ...(resetsPage ? { page: 1 } : {}) });
      startNavigation(() => {
        router.push(withQuery(ROUTES.REPORTS, query));
      });
    },
    [router, view],
  );

  const columns = useMemo<DataTableColumn<ReportRow, ReportColumnKey>[]>(
    () => [
      {
        key: REPORT_SORT.ENTITY,
        header: t('columns.entity'),
        sortable: true,
        cell: (row) => (
          <span className={styles.pair}>
            <span className={styles.name}>{row.entityName}</span>
            {/* D-A's scope, under the name — the artboard's "VSME Basic" line. */}
            <span className={styles.quiet}>{t(`scope.${row.scope}`)}</span>
          </span>
        ),
      },
      {
        // The period is what a year is the name of, so the column is the period's and orders by its year.
        key: REPORT_SORT.YEAR,
        header: t('columns.period'),
        sortable: true,
        size: COLUMN_SIZE.FIT,
        cell: (row) => (
          <span className={styles.pair}>
            <span>{row.fiscalYear}</span>
            <span className={styles.quiet}>
              {dateRange({ format, from: calendarDayOf(row.start), to: calendarDayOf(row.end), as: 'calendarShort' })}
            </span>
          </span>
        ),
      },
      {
        key: REPORT_SORT.STATUS,
        header: t('columns.status'),
        sortable: true,
        // FR-25 AC-3 (task 42.2): the state with the last run's count beneath it. The column orders by the state, the
        // count being a reading of a run rather than a fact of the report a reader orders by.
        cell: (row) => <ReportState row={row} />,
      },
      {
        key: REPORT_SORT.ACTIVITY,
        header: t('columns.activity'),
        sortable: true,
        size: COLUMN_SIZE.FIT,
        // **The instant alone, without the artboard's "· Ana R."** — `GET /reports` answers no
        // actor, and who last touched a report is provenance (§6.13's chip, UX-68's history) that
        // reaches a screen only when a read answers it. Formatted through a named format, never a
        // pattern written here (NFR-26).
        cell: (row) => format.dateTime(new Date(row.lastActivityAt), 'short'),
      },
      {
        key: REPORT_COLUMN.PIN,
        header: t('columns.pin'),
        size: COLUMN_SIZE.FIT,
        // DR-4 made visible, and this is task 32.3's deliverable: *"a report … **displays its
        // pinned versions**"*, plural. **Both**: they are separate facts — FR-69 migrates them independently — so
        // a reader checking one learns nothing about the other. No standing is claimed: nothing yet tells a screen a
        // version has been superseded, and `PeriodsList` records the same restraint.
        cell: (row) => (
          <VersionPins>
            <VersionPinIndicator label={t('columns.template')} version={row.templateVersion} />
            <VersionPinIndicator label={t('columns.taxonomy')} version={row.taxonomyVersion} />
          </VersionPins>
        ),
      },
      {
        key: REPORT_COLUMN.ACTIONS,
        header: t('columns.actions'),
        size: COLUMN_SIZE.FIT,
        cell: (row) => <ReportRowActions row={row} membership={membership} />,
      },
    ],
    [format, membership, t],
  );

  return (
    <IndexView<ReportRow, ReportColumnKey>
      page={page}
      caption={t('caption')}
      columns={columns}
      rowKey={(row) => row.id}
      toolbar={
        <ReportsToolbar
          search={<ListSearch value={view.q} label={t('searchLabel')} onSearchAction={(q) => setView({ q })} />}
          view={view}
          options={options}
          membership={membership}
          onViewChangeAction={setView}
        />
      }
      sort={{ column: view.sort, direction: view.direction }}
      onSortChange={(sort) => setView({ sort: sort.column as ReportSort, direction: sort.direction })}
      onPageChange={(next) => setView({ page: next })}
      // UX-141's size, which resets the page as every other change of view does (task 203.1).
      onPageSizeChange={(size) => setView({ pageSize: toPageSize(size) })}
      empty={{
        firstUse: <ReportsFirstUse membership={membership} />,
        filtered: (
          <ReportsNoMatch
            // Every report, so the search goes with the facets: clearing half of them could leave the list as empty.
            onClearAction={() =>
              setView({ q: '', status: REPORT_FILTER_ANY, entity: REPORT_FILTER_ANY, year: REPORT_FILTER_ANY })
            }
          />
        ),
      }}
    />
  );
}
