'use client';

import type { MonitorRelationship } from '@easyesg/contracts';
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
import { useCallback, useMemo, useState, useTransition } from 'react';
import { Link, useRouter } from '@/i18n/navigation';
import { calendarDay } from '@/lib/legal-date';
import { ROSTER_FILTER_ANY, rosterViewQuery, type RosterView } from '@/lib/relationship-roster';
import { ROUTES, withQuery } from '@/lib/routes';
import { IndexView } from '@/shared/index-view';
import { ListSearch } from '@/shared/list-search';
import { isWaiting, type MonitorEnding, type MonitorRosterPage } from '../tools/monitor-roster';
import { MONITOR_ROSTER_MESSAGES } from '../../shared/monitor-roster-messages';
import { MonitorRosterRowActions } from './monitor-roster-row-actions';
import { MonitorRosterToolbar } from './monitor-roster-toolbar';
import styles from './monitor-roster.module.css';

/** S-44's columns. None sorts: the roster's one order is the api's, client name A to Z. */
const MONITOR_ROSTER_COLUMN = {
  CLIENT: 'client',
  STATE: 'state',
  EXPIRY: 'expiry',
  ACTIONS: 'actions',
} as const;

type MonitorRosterColumnKey = (typeof MONITOR_ROSTER_COLUMN)[keyof typeof MONITOR_ROSTER_COLUMN];

/** The shell asks for a sort; this list has one order and no sortable column, so a change of it changes nothing. */
const FIXED_SORT = { column: MONITOR_ROSTER_COLUMN.CLIENT, direction: SORT_DIRECTION.ASCENDING } as const;
const KEEP_ORDER = (): void => undefined;

/** What the last ending was, for the notice above the list — one value, the ending and whom it ended. */
type Ended = { readonly ending: MonitorEnding; readonly client: string } | null;

/**
 * S-44's list (task 245.3; UC-219, UC-220; `design_spec.md` S-44), an instance of the Index archetype as S-40 is: every
 * client in its six states, the end date where one was set, and for a request still waiting for its company, *not
 * registered* with the address it invited (FR-216 AC-4). No plan is shown — no monitoring plan exists.
 *
 * **The view lives in the address** (UX-4); the one other state is the notice an ending leaves, which nothing else moves
 * with. **The actions column is the Administrator's alone**, since its one act is theirs (`architecture.md` §12.5.6's
 * task-245 row (7)); an officer's list has three columns and no first-use action, their clients being assigned to them.
 */
export function MonitorRosterList({
  page,
  view,
  administrator,
}: {
  readonly page: MonitorRosterPage;
  readonly view: RosterView;
  readonly administrator: boolean;
}) {
  const t = useTranslations(MONITOR_ROSTER_MESSAGES);
  const format = useFormatter();
  const router = useRouter();
  const [, startNavigation] = useTransition();
  const [ended, setEnded] = useState<Ended>(null);

  const setView = useCallback(
    (next: Partial<RosterView>) => {
      // Any change but the page's resets it: page 3 of a list that just became one page long reads as *no matches*.
      const query = rosterViewQuery({ ...view, ...next, ...(next.page === undefined ? { page: 1 } : {}) });
      startNavigation(() => router.push(withQuery(ROUTES.MONITOR_CLIENTS, query)));
    },
    [router, view],
  );
  const clearFilters = useCallback(() => setView({ state: ROSTER_FILTER_ANY, q: '' }), [setView]);

  const columns = useMemo<DataTableColumn<MonitorRelationship, MonitorRosterColumnKey>[]>(
    () => [
      {
        key: MONITOR_ROSTER_COLUMN.CLIENT,
        header: t('columns.client'),
        cell: (entry) => (
          <span className={styles.client}>
            <span>{entry.clientName}</span>
            {isWaiting(entry) ? (
              <span className={`t-caption ${styles.waiting}`}>
                {t('notRegistered', { email: entry.invitedEmail ?? '' })}
              </span>
            ) : null}
          </span>
        ),
      },
      {
        key: MONITOR_ROSTER_COLUMN.STATE,
        header: t('columns.state'),
        cell: (entry) => <span>{t(`state.${entry.state}`)}</span>,
      },
      {
        key: MONITOR_ROSTER_COLUMN.EXPIRY,
        header: t('columns.expiry'),
        cell: (entry) => (
          <span className="t-numeric">
            {entry.expiresOn === null
              ? t('expiry.none')
              : t('expiry.until', { date: format.dateTime(calendarDay(entry.expiresOn), 'calendar') })}
          </span>
        ),
      },
      ...(administrator
        ? [
            {
              key: MONITOR_ROSTER_COLUMN.ACTIONS,
              header: t('columns.actions'),
              size: COLUMN_SIZE.FIT,
              cell: (entry: MonitorRelationship) => (
                <MonitorRosterRowActions entry={entry} onEndedAction={setEnded} />
              ),
            },
          ]
        : []),
    ],
    [administrator, format, t],
  );

  return (
    <>
      {ended === null ? null : (
        <Callout
          intent={CALLOUT_INTENT.SUCCESS}
          title={t(`ending.${ended.ending}.success.title`)}
          // The body says what happened; nothing is left to do.
          action={null}
        >
          {t(`ending.${ended.ending}.success.body`, { client: ended.client })}
        </Callout>
      )}
      <ListSearch value={view.q} label={t('searchLabel')} onSearchAction={(q) => setView({ q })} />
      <MonitorRosterToolbar view={view} administrator={administrator} onViewChangeAction={setView} />

      <IndexView<MonitorRelationship, MonitorRosterColumnKey>
        page={page}
        caption={t('caption')}
        columns={columns}
        rowKey={(entry) => entry.id}
        sort={FIXED_SORT}
        onSortChange={KEEP_ORDER}
        onPageChange={(next) => setView({ page: next })}
        onPageSizeChange={(size) => setView({ pageSize: toPageSize(size) })}
        empty={{
          firstUse: administrator ? (
            <EmptyState
              title={t('empty.firstUse.title')}
              action={
                <Button asChild>
                  <Link href={ROUTES.MONITOR_CLIENT_ADD}>{t('empty.firstUse.action')}</Link>
                </Button>
              }
            >
              {t('empty.firstUse.body')}
            </EmptyState>
          ) : (
            // Nothing on this screen assigns a client: the body names who does.
            <EmptyState title={t('empty.officer.title')} action={null}>
              {t('empty.officer.body')}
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
