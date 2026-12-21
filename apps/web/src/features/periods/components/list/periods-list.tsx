'use client';

import type { ReportingEntity } from '@easyesg/contracts';
import {
  COLUMN_ALIGN,
  COLUMN_SIZE,
  toPageSize,
  StatusChip,
  TextLink,
  VersionPinIndicator,
} from '@easyesg/ui';
import type { DataTableColumn } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useCallback, useMemo, useTransition } from 'react';
import { IndexView } from '@/shared/index-view';
import { Link, useRouter } from '@/i18n/navigation';
import { entityPeriodsRoute, periodRoute, withQuery } from '@/lib/routes';
import {
  PERIOD_FILTER_ANY,
  PERIOD_SORT,
  PERIOD_STANDING_MEANING,
  periodViewQuery,
  type PeriodPage,
  type PeriodRow,
  type PeriodSort,
  type PeriodView,
} from '../../tools/periods';
import { PERIODS_MESSAGES } from '../shared/periods-messages';
import { PeriodsFirstUse } from '../states/periods-first-use';
import { PeriodsNoMatch } from '../states/periods-no-match';
import { PeriodRowMenu } from './period-row-menu';
import { PeriodsToolbar } from './periods-toolbar';

/**
 * S-14's list, as an instance of the Index archetype (§4.6).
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
        cell: (row) => (
          <TextLink asChild>
            <Link href={periodRoute({ entityId, periodId: row.id, from: view.from })}>{row.fiscalYear}</Link>
          </TextLink>
        ),
      },
      {
        key: PERIOD_COLUMN.DATES,
        header: t('columns.dates'),
        // Rendered as the ISO days they are, not reformatted: NFR-26 wants a locale-derived format
        // and §11.5 has no date-display component yet, so inventing a format here would be the
        // one-off UX-89 forbids. The boundary is exact and unambiguous meanwhile, which is the
        // property that matters most on this screen.
        cell: (row) => (
          <span className="t-numeric">{t('columns.datesValue', { start: row.start, end: row.end })}</span>
        ),
      },
      {
        key: PERIOD_SORT.DUE,
        header: t('columns.due'),
        sortable: true,
        cell: (row) =>
          row.due === null ? (
            <span className="t-caption">{t('columns.dueNone')}</span>
          ) : (
            <span className="t-numeric">{row.due}</span>
          ),
      },
      {
        key: PERIOD_COLUMN.PIN,
        header: t('columns.pin'),
        // DR-4 made visible. The indicator carries no standing here because nothing yet tells a
        // screen a version has been superseded — task 33.3 registers the second version that makes
        // the question answerable, and until then claiming *in force* is the only honest answer.
        cell: (row) => (
          <VersionPinIndicator label={t('columns.taxonomy')} version={row.taxonomyVersion} />
        ),
      },
      {
        key: PERIOD_SORT.STANDING,
        header: t('columns.standing'),
        sortable: true,
        cell: (row) => (
          <StatusChip meaning={PERIOD_STANDING_MEANING[row.standing]}>{t(`standing.${row.standing}`)}</StatusChip>
        ),
      },
      {
        // 30 Sep 2026, project owner: each row ends in its action — *edit* for an open period and *view* for a locked one,
        // whose record is read-only (FR-22) — and since 19 Oct 2026 in one ⋯, as S-13's rows do (`PeriodRowMenu`).
        key: PERIOD_COLUMN.ACTIONS,
        header: t('columns.actions'),
        align: COLUMN_ALIGN.END,
        size: COLUMN_SIZE.FIT,
        cell: (row) => <PeriodRowMenu entityId={entityId} row={row} from={view.from} />,
      },
    ],
    [entityId, t, view.from],
  );

  return (
    <>
      <PeriodsToolbar
        entity={entity}
        from={view.from}
        standing={view.standing}
        onStandingChangeAction={(standing) => setView({ standing })}
      />

      <IndexView<PeriodRow, PeriodColumnKey>
        page={page}
        caption={t('caption')}
        columns={columns}
        rowKey={(row) => row.id}
        sort={{ column: view.sort, direction: view.direction }}
        onSortChange={(sort) =>
          setView({ sort: sort.column as PeriodSort, direction: sort.direction })
        }
        onPageChange={(next) => setView({ page: next })}
        // UX-141's size, which resets the page as every other change of view does (task 203.1).
        onPageSizeChange={(size) => setView({ pageSize: toPageSize(size) })}
        empty={{
          firstUse: <PeriodsFirstUse entity={entity} from={view.from} />,
          filtered: <PeriodsNoMatch onClearAction={() => setView({ standing: PERIOD_FILTER_ANY })} />,
        }}
      />
    </>
  );
}
