'use client';

import type { ProgressBoard, ProgressEntry } from '@easyesg/contracts';
import {
  Callout,
  COLUMN_SIZE,
  StatusChip,
  toPageSize,
  type DataTableColumn,
} from '@easyesg/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { useCallback, useMemo, useState, useTransition } from 'react';
import { useRouter } from '@/i18n/navigation';
import { calendarDay } from '@/lib/legal-date';
import type { Notice } from '@/lib/notice';
import { ROUTES, withQuery } from '@/lib/routes';
import { CompletionPercent } from '@/shared/completion-percent';
import { IndexView } from '@/shared/index-view';
import { ListSearch } from '@/shared/list-search';
import { useWorkbookExport } from '@/shared/use-workbook-export';
import { saveMonitorWorkbook } from '../../../shared/save-monitor-workbook';
import { MonitorExportNotice } from '../../../shared/monitor-export-notice';
import {
  PROGRESS_EXPORT_NAME,
  PROGRESS_EXPORT_PATH,
  STATE_FILTER_ANY,
  STATE_MEANING,
  applyProgressView,
  mayOpenReport,
  progressViewQuery,
  type ProgressView,
} from '../../tools/progress-board';
import { PROGRESS_PANEL, remindableEntries } from '../../tools/reminder';
import { MonitorProgressCounts } from '../counts/monitor-progress-counts';
import { MONITOR_PROGRESS_MESSAGES } from '../shared/monitor-progress-messages';
import { MonitorProgressOpen } from './monitor-progress-open';
import { MonitorProgressRemind } from '../reminder/monitor-progress-remind';
import { MonitorProgressToolbar } from './monitor-progress-toolbar';
import styles from '../shared/monitor-progress.module.css';
import { useProgressPanel } from '../shared/use-progress-panel';
import { MonitorProgressFirstUse } from '../states/monitor-progress-first-use';
import { MonitorProgressNoMatch } from '../states/monitor-progress-no-match';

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

/** The board whole, every row the reader may see, whatever the facet and the search hold (task-250 row (9)). */
const saveProgress = saveMonitorWorkbook({ path: PROGRESS_EXPORT_PATH, fallbackName: PROGRESS_EXPORT_NAME });

/** The element saying a row's company has chosen no report yet, which its waiting control points at. */
const notNamedId = (entry: ProgressEntry): string => `${entry.request.id}-not-named`;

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
  const workbook = useWorkbookExport(saveProgress);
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
        cell: (entry) => <span className={styles.name}>{entry.request.clientName}</span>,
      },
      {
        key: PROGRESS_COLUMN.YEAR,
        header: t('columns.year'),
        size: COLUMN_SIZE.FIT,
        // A year is text, never a number ICU would separate.
        cell: (entry) => <span className={styles.year}>{String(entry.request.fiscalYear)}</span>,
      },
      {
        key: PROGRESS_COLUMN.SCOPE,
        header: t('columns.scope'),
        cell: (entry) => <span>{t(`scope.${entry.request.scope}`)}</span>,
      },
      {
        key: PROGRESS_COLUMN.DUE,
        header: t('columns.due'),
        size: COLUMN_SIZE.FIT,
        cell: (entry) => <span>{format.dateTime(calendarDay(entry.request.dueDate), 'calendar')}</span>,
      },
      {
        key: PROGRESS_COLUMN.STATE,
        header: t('columns.state'),
        cell: (entry) => (
          <span className={styles.state}>
            <StatusChip meaning={STATE_MEANING[entry.state]}>{t(`state.${entry.state}`)}</StatusChip>
            {mayOpenReport(entry) ? null : (
              <span id={notNamedId(entry)} className={`t-caption ${styles.muted}`}>
                {t('notNamed')}
              </span>
            )}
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
            <CompletionPercent percent={entry.completionPercent} note={t(`completion.from.${entry.figuresFrom}`)} />
          ),
      },
      {
        key: PROGRESS_COLUMN.ACTIONS,
        header: t('columns.actions'),
        size: COLUMN_SIZE.FIT,
        cell: (entry) => (
          <MonitorProgressOpen
            clientOrganizationId={entry.request.clientOrganizationId}
            client={entry.request.clientName}
            // The words beneath the state say why the control waits.
            unavailable={mayOpenReport(entry) ? null : { describedBy: notNamedId(entry) }}
          />
        ),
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
      <MonitorExportNotice workbook={workbook} />
      <MonitorProgressCounts counts={board.counts} />

      <IndexView<ProgressEntry, ProgressColumnKey>
        toolbar={
          <MonitorProgressToolbar
            search={<ListSearch value={view.q} label={t('searchLabel')} onSearchAction={(q) => setView({ q })} />}
            view={view}
            workbook={workbook}
            remindable={remindable.length > 0}
            onViewChangeAction={setView}
          />
        }
        page={page}
        caption={t('caption')}
        columns={columns}
        rowKey={(entry) => entry.request.id}
        onPageChange={(next) => setView({ page: next })}
        onPageSizeChange={(size) => setView({ pageSize: toPageSize(size) })}
        empty={{
          firstUse: <MonitorProgressFirstUse />,
          filtered: <MonitorProgressNoMatch onClearAction={clearFilters} />,
        }}
      />
      {panel === PROGRESS_PANEL.REMIND && remindable.length > 0 ? (
        <MonitorProgressRemind entries={remindable} onDoneAction={setNotice} />
      ) : null}
    </>
  );
}
