'use client';

import { RELATIONSHIP_STATE, type AdvisorRosterEntry } from '@easyesg/contracts';
import {
  Callout,
  CALLOUT_INTENT,
  COLUMN_SIZE,
  StatusChip,
  toPageSize,
  type DataTableColumn,
} from '@easyesg/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { useCallback, useMemo, useState, useTransition, type ReactNode } from 'react';
import { IndexView } from '@/shared/index-view';
import { ListSearch } from '@/shared/list-search';
import { useRouter } from '@/i18n/navigation';
import { calendarDay } from '@/lib/legal-date';
import { ROUTES, withQuery } from '@/lib/routes';
import {
  RELATIONSHIP_STATE_MEANING,
  ROSTER_FILTER_ANY,
  rosterViewQuery,
  type RosterView,
} from '@/lib/relationship-roster';
import type { RosterEnding, RosterPage, RosterRow } from '../../tools/roster';
import { ROSTER_MESSAGES } from '../../../shared/roster-messages';
import { RosterRowActions } from './roster-row-actions';
import { RosterToolbar } from './roster-toolbar';
import styles from '../shared/roster.module.css';
import { RosterFirstUse } from '../states/roster-first-use';
import { RosterNoMatch } from '../states/roster-no-match';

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

/** What the last ending was, for the notice above the list — one value, the ending and whom it ended. */
type Ended = { readonly ending: RosterEnding; readonly client: string } | null;

/**
 * S-40's list (task 118.1; UC-199, UC-200, UC-205; `design_spec.md` S-40), an instance of the Index archetype: every
 * client in its six states, its entity scope, its expiry and — for an active entry alone — its plan (182/146).
 *
 * **The view lives in the address** (UX-4), as S-06's does; the one other state is the notice an ending leaves, which
 * nothing else moves with. **An entry's entities are named only while it is active** (§12.5.6's task-118 row (2)): a
 * pending entry opens nothing yet, a closed one says how many it had opened, and an active one whose names could not be
 * read says so rather than claiming none. What was opened and until when is quieter on an entry that is not in force.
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

  const columns = useMemo<DataTableColumn<RosterRow, RosterColumnKey>[]>(() => {
    const inForce = (entry: AdvisorRosterEntry): boolean => entry.state === RELATIONSHIP_STATE.ACTIVE;
    const weight = (entry: AdvisorRosterEntry): string | undefined => (inForce(entry) ? undefined : styles.quiet);
    const entities = (entry: AdvisorRosterEntry): string => {
      if (entry.state === RELATIONSHIP_STATE.PENDING) return t('entities.pending');
      if (!inForce(entry)) return t('entities.closed', { count: entry.entityCount });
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
        cell: (entry) => <span className={styles.name}>{entry.clientName ?? t('unnamed')}</span>,
      },
      {
        key: ROSTER_COLUMN.STATE,
        header: t('columns.state'),
        size: COLUMN_SIZE.FIT,
        cell: (entry) => (
          <StatusChip meaning={RELATIONSHIP_STATE_MEANING[entry.state]}>{t(`state.${entry.state}`)}</StatusChip>
        ),
      },
      {
        key: ROSTER_COLUMN.ENTITIES,
        header: t('columns.entities'),
        cell: (entry) => <span className={weight(entry)}>{entities(entry)}</span>,
      },
      {
        key: ROSTER_COLUMN.EXPIRY,
        header: t('columns.expiry'),
        size: COLUMN_SIZE.FIT,
        cell: (entry) => (
          <span className={weight(entry)}>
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
        // entry and a dash for any other.
        cell: (entry) => <span className={weight(entry)}>{inForce(entry) ? t('plan.none') : t('plan.notShown')}</span>,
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
      <IndexView<RosterRow, RosterColumnKey>
        toolbar={
          <RosterToolbar
            search={<ListSearch value={view.q} label={t('searchLabel')} onSearchAction={(q) => setView({ q })} />}
            view={view}
            counter={counter}
            onViewChangeAction={setView}
          />
        }
        page={page}
        caption={t('caption')}
        columns={columns}
        rowKey={(entry) => entry.id}
        onPageChange={(next) => setView({ page: next })}
        onPageSizeChange={(size) => setView({ pageSize: toPageSize(size) })}
        empty={{
          firstUse: <RosterFirstUse />,
          filtered: <RosterNoMatch onClearAction={clearFilters} />,
        }}
      />
    </>
  );
}
