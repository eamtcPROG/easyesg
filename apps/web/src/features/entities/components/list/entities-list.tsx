'use client';

import { COLUMN_ALIGN, COLUMN_SIZE, STATUS_MEANING, toPageSize, StatusChip } from '@easyesg/ui';
import type { DataTableColumn } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useCallback, useMemo, useTransition } from 'react';
import { IndexView } from '@/shared/index-view';
import { ListSearch } from '@/shared/list-search';
import { useRouter } from '@/i18n/navigation';
import { ROUTES, withQuery } from '@/lib/routes';
import {
  ENTITY_FILTER_ANY,
  ENTITY_SORT,
  ENTITY_STANDING_MEANING,
  entityViewQuery,
  type EntityPage,
  type EntityRow,
  type EntitySort,
  type EntityView,
} from '../../tools/entities';
import { ENTITIES_MESSAGES } from '../shared/entity-messages';
import { EntitiesFirstUse } from '../states/entities-first-use';
import { EntitiesNoMatch } from '../states/entities-no-match';
import styles from '../styles/entities.module.css';
import { EntitiesToolbar } from './entities-toolbar';
import { EntityPeriodsCell } from './entity-periods-cell';
import { EntityRowActions } from './entity-row-actions';

/**
 * S-13's list, as an instance of the Index archetype (§4.6), drawn as the design review's list card since task 288.
 *
 * Everything that is not about *this* screen is `IndexShell` and the app's `IndexView` binding —
 * the empty-state choice and its rule, the table-and-pager composition, and the seven chrome
 * strings every Index needs. What is left is what only S-13 knows: its columns, its caption, and which
 * toolbar and empty states go with them.
 *
 * **No context provider, unlike S-16.** That screen's rows act — a role change, a removal, a resend
 * — so its state is several values moving on named events and belongs in a reducer. Here a row
 * *navigates*, so the only state is the view, and the view lives in the address (UX-4).
 *
 * **Every row ends in one labelled action, *Open*** (29 Sep 2026, project owner: *"to be clear for the user how to edit
 * it"*) — `EntityRowActions`. **An entity's activity is its first, with how many more it holds**: a full list made a
 * row as tall as its longest answer, and the record says them all. **A row whose codes need checking says how many**
 * (task 297): the classifier has a new revision, and *Open* is where they are replaced.
 */
/**
 * The columns that are not sort dimensions, declared rather than written into a union — the
 * convention's own reason applies: a hand-written union has no runtime value, so the key would be
 * spelled again at the column that uses it and a typo would silently produce a second column.
 */
const ENTITY_COLUMN = { IDNO: 'idno', ACTIVITY: 'activity', PERIODS: 'periods', ACTIONS: 'actions' } as const;

export type EntityColumnKey = EntitySort | (typeof ENTITY_COLUMN)[keyof typeof ENTITY_COLUMN];

export interface EntitiesListProps {
  readonly page: EntityPage;
  readonly view: EntityView;
  /** Legal-form key → its word, resolved by the page from the catalogue. */
  readonly legalForms: Readonly<Record<string, string>>;
}

export function EntitiesList({ page, view, legalForms }: EntitiesListProps) {
  const t = useTranslations(ENTITIES_MESSAGES);
  // A standing's word is the shared catalogue's, which S-12's history words it by too (task 84).
  const tStanding = useTranslations('vocabulary.entityStatuses');
  const router = useRouter();
  const [, startNavigation] = useTransition();

  const setView = useCallback(
    (next: Partial<EntityView>) => {
      // Any change to the filter or the sort resets the page: staying on page 3 of a list that has
      // just become one page long shows nothing and reads as "no matches", which is a different
      // screen. S-16 records the same rule at its own `setView`.
      const resetsPage = next.page === undefined;
      const query = entityViewQuery({ ...view, ...next, ...(resetsPage ? { page: 1 } : {}) });
      startNavigation(() => {
        router.push(withQuery(ROUTES.ENTITIES, query));
      });
    },
    [router, view],
  );

  const columns = useMemo<DataTableColumn<EntityRow, EntityColumnKey>[]>(
    () => [
      {
        key: ENTITY_SORT.NAME,
        header: t('columns.entity'),
        sortable: true,
        size: COLUMN_SIZE.FILL,
        cell: (row) => (
          <span className={styles.pair}>
            <span className={styles.name}>{row.name}</span>
            {row.legalForm ? (
              <span className={styles.quiet}>{legalForms[row.legalForm] ?? row.legalForm}</span>
            ) : null}
          </span>
        ),
      },
      {
        // Beside the name: the IDNO is how an entity is told apart from a namesake, and
        // the entity's since task 175 (FR-16 as amended).
        key: ENTITY_COLUMN.IDNO,
        header: t('columns.idno'),
        size: COLUMN_SIZE.FIT,
        cell: (row) =>
          row.idno === null ? (
            // Said rather than left blank, for `unclassified`'s reason: task 40's rules will ask for one at filing.
            <span className={styles.quiet}>{t('columns.idnoMissing')}</span>
          ) : (
            <span className={styles.idno} translate="no">
              {row.idno}
            </span>
          ),
      },
      {
        key: ENTITY_COLUMN.ACTIVITY,
        header: t('columns.activity'),
        size: COLUMN_SIZE.FILL,
        cell: (row) =>
          row.activity.length > 0 ? (
            <span className={styles.pair}>
              <span className={styles.activity}>{row.activity[0]}</span>
              {row.activity.length > 1 ? (
                <span className={styles.quiet}>{t('columns.activityMore', { count: row.activity.length - 1 })}</span>
              ) : null}
              {row.activitiesToReview > 0 ? (
                <span>
                  <StatusChip meaning={STATUS_MEANING.ATTENTION}>
                    {t('columns.activitiesToReview', { count: row.activitiesToReview })}
                  </StatusChip>
                </span>
              ) : null}
            </span>
          ) : (
            // Not an empty cell: an unclassified entity is a state FR-17 permits and task 40's
            // rules will refuse at filing time, so the row says so rather than looking like a
            // rendering failure.
            <span className={styles.quiet}>{t('columns.unclassified')}</span>
          ),
      },
      {
        key: ENTITY_SORT.SITES,
        header: t('columns.sites'),
        sortable: true,
        align: COLUMN_ALIGN.END,
        size: COLUMN_SIZE.FIT,
        cell: (row) => row.siteCount,
      },
      {
        // The way into S-14 for the row's entity, and one of the short columns: two years and their standing at most.
        key: ENTITY_COLUMN.PERIODS,
        header: t('columns.periods'),
        size: COLUMN_SIZE.FIT,
        cell: (row) => <EntityPeriodsCell row={row} />,
      },
      {
        key: ENTITY_SORT.STANDING,
        header: t('columns.standing'),
        sortable: true,
        size: COLUMN_SIZE.FIT,
        cell: (row) => (
          <StatusChip meaning={ENTITY_STANDING_MEANING[row.standing]}>{tStanding(row.standing)}</StatusChip>
        ),
      },
      {
        key: ENTITY_COLUMN.ACTIONS,
        header: t('columns.actions'),
        size: COLUMN_SIZE.FIT,
        cell: (row) => <EntityRowActions row={row} />,
      },
    ],
    [t, tStanding, legalForms],
  );

  return (
    <IndexView<EntityRow, EntityColumnKey>
      page={page}
      caption={t('caption')}
      columns={columns}
      rowKey={(row) => row.id}
      toolbar={
        <EntitiesToolbar
          search={<ListSearch value={view.q} label={t('searchLabel')} onSearchAction={(q) => setView({ q })} />}
          standing={view.standing}
          onStandingChangeAction={(standing) => setView({ standing })}
        />
      }
      sort={{ column: view.sort, direction: view.direction }}
      onSortChange={(sort) => setView({ sort: sort.column as EntitySort, direction: sort.direction })}
      onPageChange={(next) => setView({ page: next })}
      // UX-141's size, which resets the page as every other change of view does (task 203.1).
      onPageSizeChange={(size) => setView({ pageSize: toPageSize(size) })}
      empty={{
        firstUse: <EntitiesFirstUse />,
        filtered: <EntitiesNoMatch onClearAction={() => setView({ standing: ENTITY_FILTER_ANY })} />,
      }}
    />
  );
}
