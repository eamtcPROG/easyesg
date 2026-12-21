'use client';

import type { ReportingEntity } from '@easyesg/contracts';
import { COLUMN_SIZE, toPageSize, VersionPinIndicator } from '@easyesg/ui';
import type { DataTableColumn } from '@easyesg/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { useCallback, useMemo, useTransition } from 'react';
import { useRouter } from '@/i18n/navigation';
import { dateRange } from '@/lib/date-range';
import { calendarDayOf } from '@/lib/legal-date';
import { entityPeriodsRoute, withQuery } from '@/lib/routes';
import { IndexView } from '@/shared/index-view';
import {
  PERIOD_FILTER_ANY,
  PERIOD_SORT,
  periodViewQuery,
  type PeriodPage,
  type PeriodRow,
  type PeriodSort,
  type PeriodView,
} from '../../tools/periods';
import { PeriodStandingChip } from '../shared/period-standing-chip';
import { PERIODS_MESSAGES } from '../shared/periods-messages';
import styles from '../shared/periods.module.css';
import { PeriodsFirstUse } from '../states/periods-first-use';
import { PeriodsNoMatch } from '../states/periods-no-match';
import { PeriodRowActions } from './period-row-actions';
import { PeriodsToolbar } from './periods-toolbar';

/**
 * S-14's list, as an instance of the Index archetype (§4.6), drawn as the design review's list card since task 288.
 *
 * `EntitiesList`'s shape — everything that is not about *this* screen is `IndexShell` and the app's
 * `IndexView` binding, and a row navigates rather than acts, so the only state is the view and the
 * view lives in the address (UX-4). No provider and no reducer for one value.
 */

/** Columns that are not sort dimensions, declared rather than written as a union — the convention's
 *  own reason: a hand-written union has no runtime value, so a typo makes a second column. */
const PERIOD_COLUMN = { DATES: 'dates', PIN: 'pin', ACTIONS: 'actions' } as const;

export type PeriodColumnKey = PeriodSort | (typeof PERIOD_COLUMN)[keyof typeof PERIOD_COLUMN];

export interface PeriodsListProps {
  /**
   * The entity these periods are of: its id for the addresses, and its status, which the filter row and the first-use
   * state ask before they offer *open a period* (`takesNewPeriod`). Nothing more of the record crosses.
   */
  readonly entity: Pick<ReportingEntity, 'id' | 'status'>;
  readonly page: PeriodPage;
  readonly view: PeriodView;
}

export function PeriodsList({ entity, page, view }: PeriodsListProps) {
  const entityId = entity.id;
  const t = useTranslations(PERIODS_MESSAGES);
  const format = useFormatter();
  const router = useRouter();
  const [, startNavigation] = useTransition();

  const setView = useCallback(
    (next: Partial<PeriodView>) => {
      // Any filter or sort change resets the page: staying on page 3 of a list that has become one
      // page long shows nothing and reads as "no matches", which is a different screen.
      const resetsPage = next.page === undefined;
      const query = periodViewQuery({ ...view, ...next, ...(resetsPage ? { page: 1 } : {}) });
      startNavigation(() => {
        router.push(withQuery(entityPeriodsRoute(entityId), query));
      });
    },
    [entityId, router, view],
  );

  const columns = useMemo<DataTableColumn<PeriodRow, PeriodColumnKey>[]>(
    () => [
      {
        key: PERIOD_SORT.YEAR,
        header: t('columns.year'),
        sortable: true,
        size: COLUMN_SIZE.FILL,
        cell: (row) => <span className={styles.year}>{row.fiscalYear}</span>,
      },
      {
        key: PERIOD_COLUMN.DATES,
        header: t('columns.dates'),
        size: COLUMN_SIZE.FILL,
        // The days themselves, not instants (NFR-34): `calendarDayOf` holds each at UTC midnight and the format reads it
        // there, so no reader's zone moves a period's boundary.
        cell: (row) => (
          <span className={styles.unbroken}>
            {dateRange({ format, from: calendarDayOf(row.start), to: calendarDayOf(row.end), as: 'calendarShort' })}
          </span>
        ),
      },
      {
        key: PERIOD_SORT.DUE,
        header: t('columns.due'),
        sortable: true,
        size: COLUMN_SIZE.FILL,
        cell: (row) =>
          row.due === null ? (
            <span className={styles.quiet}>{t('columns.dueNone')}</span>
          ) : (
            <span className={styles.unbroken}>{format.dateTime(calendarDayOf(row.due), 'calendarShort')}</span>
          ),
      },
      {
        key: PERIOD_COLUMN.PIN,
        header: t('columns.pin'),
        size: COLUMN_SIZE.FILL,
        // DR-4 made visible. The indicator carries no standing here because nothing yet tells a
        // screen a version has been superseded — task 33.3 registers the second version that makes
        // the question answerable, and until then claiming *in force* is the only honest answer.
        cell: (row) => <VersionPinIndicator label={t('columns.taxonomy')} version={row.taxonomyVersion} />,
      },
      {
        key: PERIOD_SORT.STANDING,
        header: t('columns.standing'),
        sortable: true,
        size: COLUMN_SIZE.FIT,
        cell: (row) => <PeriodStandingChip standing={row.standing} />,
      },
      {
        key: PERIOD_COLUMN.ACTIONS,
        header: t('columns.actions'),
        size: COLUMN_SIZE.FIT,
        cell: (row) => <PeriodRowActions entityId={entityId} row={row} from={view.from} />,
      },
    ],
    [entityId, format, t, view.from],
  );

  return (
    <IndexView<PeriodRow, PeriodColumnKey>
      page={page}
      caption={t('caption')}
      columns={columns}
      rowKey={(row) => row.id}
      toolbar={
        <PeriodsToolbar
          entity={entity}
          from={view.from}
          standing={view.standing}
          onStandingChangeAction={(standing) => setView({ standing })}
        />
      }
      sort={{ column: view.sort, direction: view.direction }}
      onSortChange={(sort) => setView({ sort: sort.column as PeriodSort, direction: sort.direction })}
      onPageChange={(next) => setView({ page: next })}
      // UX-141's size, which resets the page as every other change of view does (task 203.1).
      onPageSizeChange={(size) => setView({ pageSize: toPageSize(size) })}
      empty={{
        firstUse: <PeriodsFirstUse entity={entity} from={view.from} />,
        filtered: <PeriodsNoMatch onClearAction={() => setView({ standing: PERIOD_FILTER_ANY })} />,
      }}
    />
  );
}
