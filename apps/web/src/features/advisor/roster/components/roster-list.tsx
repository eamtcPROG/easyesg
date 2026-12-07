'use client';

import { RELATIONSHIP_STATE, type AdvisorRosterEntry } from '@easyesg/contracts';
import {
  Button,
  BUTTON_VARIANT,
  Callout,
  CALLOUT_INTENT,
  COLUMN_SIZE,
  EmptyState,
  SORT_DIRECTION,
  toPageSize,
  type DataTableColumn,
} from '@easyesg/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { useCallback, useMemo, useState, useTransition, type ReactNode } from 'react';
import { IndexView } from '@/shared/index-view';
import { ListSearch } from '@/shared/list-search';
import { Link, useRouter } from '@/i18n/navigation';
import { calendarDay } from '@/lib/legal-date';
import { ROUTES, withQuery } from '@/lib/routes';
import { ROSTER_FILTER_ANY, rosterViewQuery, type RosterView } from '@/lib/relationship-roster';
import type { RosterEnding, RosterPage } from '../tools/roster';
import { ROSTER_MESSAGES } from '../../shared/roster-messages';
import { RosterRowActions } from './roster-row-actions';
import { RosterToolbar } from './roster-toolbar';
import styles from './roster.module.css';

/** S-40's columns. None sorts: the roster's one order is the api's, client name A to Z (`roster.ts`). */
const ROSTER_COLUMN = {
  CLIENT: 'client',
  STATE: 'state',
  ENTITIES: 'entities',
  EXPIRY: 'expiry',
  PLAN: 'plan',
  ACTIONS: 'actions',
} as const;

type RosterColumnKey = (typeof ROSTER_COLUMN)[keyof typeof ROSTER_COLUMN];

/** The shell asks for a sort; this list has one order and no sortable column, so a change of it changes nothing. */
const FIXED_SORT = { column: ROSTER_COLUMN.CLIENT, direction: SORT_DIRECTION.ASCENDING } as const;
const KEEP_ORDER = (): void => undefined;

/** What the last ending was, for the notice above the list — one value, the ending and whom it ended. */
type Ended = { readonly ending: RosterEnding; readonly client: string } | null;

/**
 * S-40's list (task 118.1; UC-199, UC-200, UC-205; `design_spec.md` S-40), an instance of the Index archetype: every
 * client in its six states, its entity scope, its expiry and — for an active entry alone — its plan (182/146).
 *
 * **The view lives in the address** (UX-4), as S-06's does; the one other state is the notice an ending leaves, which
 * nothing else moves with. **An entry's entities are named only while it is active** (§12.5.6's task-118 row (2)): a
 * pending entry opens nothing yet, a closed one says how many it had opened, and an active one whose names could not be
 * read says so rather than claiming none.
 */
export function RosterList({
  page,
  view,
  counter,
}: {
  readonly page: RosterPage;
  readonly view: RosterView;
  /** The client counter, drawn by the section on the server and placed by the toolbar. */
  readonly counter: ReactNode;
}) {
  const t = useTranslations(ROSTER_MESSAGES);
  const format = useFormatter();
  const router = useRouter();
  const [, startNavigation] = useTransition();
  const [ended, setEnded] = useState<Ended>(null);

  const setView = useCallback(
    (next: Partial<RosterView>) => {
      // Any change but the page's resets it: page 3 of a list that just became one page long reads as *no matches*.
      const query = rosterViewQuery({ ...view, ...next, ...(next.page === undefined ? { page: 1 } : {}) });
      startNavigation(() => router.push(withQuery(ROUTES.CLIENTS, query)));
    },
    [router, view],
  );
  const clearFilters = useCallback(() => setView({ state: ROSTER_FILTER_ANY, q: '' }), [setView]);

  const columns = useMemo<DataTableColumn<AdvisorRosterEntry, RosterColumnKey>[]>(() => {
    const entities = (entry: AdvisorRosterEntry): string => {
      if (entry.state === RELATIONSHIP_STATE.PENDING) return t('entities.pending');
      if (entry.state !== RELATIONSHIP_STATE.ACTIVE) return t('entities.closed', { count: entry.entityCount });
      if (entry.entities === null) return t('entities.unreadable');
      if (entry.entities.length === 0) return t('entities.none');
      return format.list(
        entry.entities.map((entity) => entity.name),
        'enumeration',
      );
    };
    return [
      {
        key: ROSTER_COLUMN.CLIENT,
        header: t('columns.client'),
        cell: (entry) => <span className={styles.client}>{entry.clientName ?? t('unnamed')}</span>,
      },
      {
        key: ROSTER_COLUMN.STATE,
        header: t('columns.state'),
        cell: (entry) => <span>{t(`state.${entry.state}`)}</span>,
      },
      {
        key: ROSTER_COLUMN.ENTITIES,
        header: t('columns.entities'),
        cell: (entry) => <span>{entities(entry)}</span>,
      },
      {
        key: ROSTER_COLUMN.EXPIRY,
        header: t('columns.expiry'),
        cell: (entry) => (
          <span className="t-numeric">
            {entry.expiresOn === null
              ? t('expiry.none')
              : t('expiry.until', { date: format.dateTime(calendarDay(entry.expiresOn), 'calendar') })}
          </span>
        ),
      },
      {
        key: ROSTER_COLUMN.PLAN,
        header: t('columns.plan'),
        // The client's plan, an active entry's alone (182/146). The api answers none until the billing context names
        // plans (task 54.4), and a plan's name has no words here before then: the cell says *no plan* for an active
        // entry and nothing for any other.
        cell: (entry) => (entry.state === RELATIONSHIP_STATE.ACTIVE ? <span>{t('plan.none')}</span> : null),
      },
      {
        key: ROSTER_COLUMN.ACTIONS,
        header: t('columns.actions'),
        size: COLUMN_SIZE.FIT,
        cell: (entry) => <RosterRowActions entry={entry} onEndedAction={setEnded} />,
      },
    ];
  }, [format, t]);

  return (
    <>
      {ended === null ? null : (
        <Callout
          intent={CALLOUT_INTENT.SUCCESS}
          title={t(`ending.${ended.ending}.success.title`)}
          // The body says what happened and who was told; nothing is left to do.
          action={null}
        >
          {t(`ending.${ended.ending}.success.body`, { client: ended.client })}
        </Callout>
      )}
      <ListSearch value={view.q} label={t('searchLabel')} onSearchAction={(q) => setView({ q })} />
      <RosterToolbar view={view} counter={counter} onViewChangeAction={setView} />

      <IndexView<AdvisorRosterEntry, RosterColumnKey>
        page={page}
        caption={t('caption')}
        columns={columns}
        rowKey={(entry) => entry.id}
        sort={FIXED_SORT}
        onSortChange={KEEP_ORDER}
        onPageChange={(next) => setView({ page: next })}
        onPageSizeChange={(size) => setView({ pageSize: toPageSize(size) })}
        empty={{
          firstUse: (
            <EmptyState
              title={t('empty.firstUse.title')}
              action={
                <Button asChild>
                  <Link href={ROUTES.CLIENT_REQUEST}>{t('empty.firstUse.action')}</Link>
                </Button>
              }
            >
              {t('empty.firstUse.body')}
            </EmptyState>
          ),
          filtered: (
            <EmptyState
              title={t('empty.filtered.title')}
              action={
                <Button variant={BUTTON_VARIANT.SUBTLE} onClick={clearFilters}>
                  {t('empty.filtered.action')}
                </Button>
              }
            >
              {t('empty.filtered.body')}
            </EmptyState>
          ),
        }}
      />
    </>
  );
}
