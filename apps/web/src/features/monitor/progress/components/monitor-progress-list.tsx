'use client';

import type { ProgressBoard, ProgressEntry } from '@easyesg/contracts';
import {
  Button,
  BUTTON_VARIANT,
  Callout,
  COLUMN_SIZE,
  EmptyState,
  SORT_DIRECTION,
  StatusChip,
  toPageSize,
  type DataTableColumn,
} from '@easyesg/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { useCallback, useMemo, useState, useTransition } from 'react';
import { Link, useRouter } from '@/i18n/navigation';
import { calendarDay } from '@/lib/legal-date';
import type { Notice } from '@/lib/notice';
import { ROUTES, withQuery } from '@/lib/routes';
import { IndexView } from '@/shared/index-view';
import { ListSearch } from '@/shared/list-search';
import {
  STATE_FILTER_ANY,
  STATE_TONE,
  applyProgressView,
  mayOpenReport,
  progressViewQuery,
  type ProgressView,
} from '../tools/progress-board';
import { PROGRESS_PANEL, remindableEntries } from '../tools/reminder';
import { MonitorProgressCounts } from './monitor-progress-counts';
import { MONITOR_PROGRESS_MESSAGES } from './monitor-progress-messages';
import { MonitorProgressOpen } from './monitor-progress-open';
import { MonitorProgressRemind } from './monitor-progress-remind';
import { MonitorProgressToolbar } from './monitor-progress-toolbar';
import styles from './monitor-progress.module.css';
import { useProgressPanel } from './use-progress-panel';

/** S-47's columns. None sorts: the board's one order is the api's, soonest due first (§5.1's S-47 row). */
const PROGRESS_COLUMN = {
  CLIENT: 'client',
  YEAR: 'year',
  SCOPE: 'scope',
  DUE: 'due',
  STATE: 'state',
  COMPLETION: 'completion',
  ACTIONS: 'actions',
} as const;

type ProgressColumnKey = (typeof PROGRESS_COLUMN)[keyof typeof PROGRESS_COLUMN];

const FIXED_SORT = { column: PROGRESS_COLUMN.DUE, direction: SORT_DIRECTION.ASCENDING } as const;
const KEEP_ORDER = (): void => undefined;

/**
 * S-47's list (task 250.1; FR-223; UC-228, UC-232; `design_spec.md` S-47), the Index skeleton S-46 is: the counts of each
 * state, then a row per open request — its client, the year and contents asked, the due date, the state, and **the
 * completion with where it was read from**, a draft or a filed report (FR-223 behaviour 2; §12.5.6's task-250 row (2)).
 * The view lives in the address (UX-4); the page is cut here, the board being every row the reader may see.
 *
 * **Late companies are reminded from here** (task 251.2; FR-228; OQ-17 — the Administrator any, an officer their own,
 * the board already cut to them): the dialogue the address names offers
 * every row the board marks `remindable` — never the page shown, so a filter hides none — and each row says beneath its
 * state when its company was last reminded. The one other state is the notice a done reminder leaves above the list,
 * S-46's.
 */
export function MonitorProgressList({ board, view }: { readonly board: ProgressBoard; readonly view: ProgressView }) {
  const t = useTranslations(MONITOR_PROGRESS_MESSAGES);
  const format = useFormatter();
  const router = useRouter();
  const [, startNavigation] = useTransition();
  const [notice, setNotice] = useState<Notice | null>(null);
  const { panel } = useProgressPanel();
  const page = useMemo(() => applyProgressView({ entries: board.entries, view }), [board.entries, view]);
  const remindable = useMemo(() => remindableEntries(board.entries), [board.entries]);

  const setView = useCallback(
    (next: Partial<ProgressView>) => {
      // Any change but the page's resets it: page 3 of a list that just became one page long reads as *no matches*.
      const query = progressViewQuery({ ...view, ...next, ...(next.page === undefined ? { page: 1 } : {}) });
      startNavigation(() => router.push(withQuery(ROUTES.MONITOR_PROGRESS, query)));
    },
    [router, view],
  );
  const clearFilters = useCallback(() => setView({ state: STATE_FILTER_ANY, q: '' }), [setView]);

  const columns = useMemo<DataTableColumn<ProgressEntry, ProgressColumnKey>[]>(
    () => [
      {
        key: PROGRESS_COLUMN.CLIENT,
        header: t('columns.client'),
        cell: (entry) => <span>{entry.request.clientName}</span>,
      },
      {
        key: PROGRESS_COLUMN.YEAR,
        header: t('columns.year'),
        // A year is text, never a number ICU would separate.
        cell: (entry) => <span className="t-numeric">{String(entry.request.fiscalYear)}</span>,
      },
      {
        key: PROGRESS_COLUMN.SCOPE,
        header: t('columns.scope'),
        cell: (entry) => <span>{t(`scope.${entry.request.scope}`)}</span>,
      },
      {
        key: PROGRESS_COLUMN.DUE,
        header: t('columns.due'),
        cell: (entry) => (
          <span className="t-numeric">{format.dateTime(calendarDay(entry.request.dueDate), 'calendar')}</span>
        ),
      },
      {
        key: PROGRESS_COLUMN.STATE,
        header: t('columns.state'),
        cell: (entry) => (
          <span className={styles.state}>
            <StatusChip tone={STATE_TONE[entry.state]}>{t(`state.${entry.state}`)}</StatusChip>
            {entry.remindedAt === null ? null : (
              <span className={`t-caption ${styles.muted}`}>
                {t('reminded', { date: format.dateTime(entry.remindedAt, 'short') })}
              </span>
            )}
          </span>
        ),
      },
      {
        key: PROGRESS_COLUMN.COMPLETION,
        header: t('columns.completion'),
        cell: (entry) =>
          entry.completionPercent === null || entry.figuresFrom === null ? (
            <span className={styles.muted}>{t('completion.none')}</span>
          ) : (
            <span className={styles.completion}>
              <span className="t-numeric">{format.number(entry.completionPercent / 100, 'percent')}</span>
              <span className={`t-caption ${styles.muted}`}>{t(`completion.from.${entry.figuresFrom}`)}</span>
            </span>
          ),
      },
      {
        key: PROGRESS_COLUMN.ACTIONS,
        header: t('columns.actions'),
        size: COLUMN_SIZE.FIT,
        cell: (entry) =>
          mayOpenReport(entry) ? (
            <MonitorProgressOpen
              clientOrganizationId={entry.request.clientOrganizationId}
              client={entry.request.clientName}
            />
          ) : null,
      },
    ],
    [format, t],
  );

  return (
    <>
      {notice === null ? null : (
        <Callout intent={notice.intent} title={notice.title} action={notice.action}>
          {notice.body}
        </Callout>
      )}
      <MonitorProgressCounts counts={board.counts} />
      <p className={`t-body ${styles.sibling}`}>
        <Link href={ROUTES.MONITOR_FIGURES}>{t('toFigures')}</Link>
      </p>
      <ListSearch value={view.q} label={t('searchLabel')} onSearchAction={(q) => setView({ q })} />
      <MonitorProgressToolbar view={view} remindable={remindable.length > 0} onViewChangeAction={setView} />

      <IndexView<ProgressEntry, ProgressColumnKey>
        page={page}
        caption={t('caption')}
        columns={columns}
        rowKey={(entry) => entry.request.id}
        sort={FIXED_SORT}
        onSortChange={KEEP_ORDER}
        onPageChange={(next) => setView({ page: next })}
        onPageSizeChange={(size) => setView({ pageSize: toPageSize(size) })}
        empty={{
          firstUse: (
            <EmptyState
              title={t('empty.firstUse.title')}
              action={
                <Button asChild variant={BUTTON_VARIANT.SECONDARY}>
                  <Link href={ROUTES.MONITOR_REQUESTS}>{t('empty.firstUse.action')}</Link>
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
      {panel === PROGRESS_PANEL.REMIND && remindable.length > 0 ? (
        <MonitorProgressRemind entries={remindable} onDoneAction={setNotice} />
      ) : null}
    </>
  );
}
