'use client';

import type { BoardClient } from '@easyesg/contracts';
import { COLUMN_SIZE, StatusChip, toPageSize, type DataTableColumn } from '@easyesg/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { useCallback, useMemo, useReducer, useTransition } from 'react';
import { saveBoard } from '@/client/client-board/save-board';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { useRouter } from '@/i18n/navigation';
import { API_OUTCOME } from '@/lib/api-outcome';
import { dateRange } from '@/lib/date-range';
import { calendarDay } from '@/lib/legal-date';
import { ROUTES, withQuery } from '@/lib/routes';
import { CompletionPercent } from '@/shared/completion-percent';
import { IndexView } from '@/shared/index-view';
import { ListSearch } from '@/shared/list-search';
import { useWorkbookExport } from '@/shared/use-workbook-export';
import { WorkbookExportButton } from '@/shared/workbook-export-button';
import { WorkbookExportNotice } from '@/shared/workbook-export-notice';
import { retryBoardClientAction } from '../../actions/actions';
import {
  applyBoardView,
  BOARD_FILTER_ANY,
  boardShape,
  boardViewQuery,
  isOverdue,
  VALIDATION_MEANING,
  type BoardLine,
  type BoardView,
} from '../../tools/board';
import { BOARD_RETRY_EVENT, boardRetryReducer, INITIAL_BOARD_RETRY } from '../../tools/board-retry';
import { BOARD_MESSAGES, BOARD_SHARED_MESSAGES } from '../shared/board-messages';
import { BoardRowEnter } from './board-row-enter';
import { BoardToolbar } from './board-toolbar';
import styles from '../shared/board.module.css';
import { BoardClientsMissing } from '../states/board-clients-missing';
import { BoardFirstUse } from '../states/board-first-use';
import { BoardNoMatch } from '../states/board-no-match';
import { BoardNothingGranted } from '../states/board-nothing-granted';

/** S-42's columns: the workbook's seven (FR-201), then *enter*. None sorts — the order is the soonest deadline's. */
const BOARD_COLUMN = {
  CLIENT: 'client',
  ENTITY: 'entity',
  PERIOD: 'period',
  DUE: 'due',
  DAYS: 'days',
  COMPLETION: 'completion',
  VALIDATION: 'validation',
  ACTIONS: 'actions',
} as const;

type BoardColumnKey = (typeof BOARD_COLUMN)[keyof typeof BOARD_COLUMN];

/**
 * S-42's list (task 118.3; UC-206, FR-200; `design_spec.md` S-42): one row per open period of each entity a client's
 * grant covers, the soonest deadline first, with the two notes the api's answer per client calls for — the clients whose
 * read failed, each with its own retry (§8.1's *partial*, D-15), and the clients whose grant opens nothing (182/148).
 *
 * **Every figure is the api's**: the days remaining, the completion and the validation word are its answer laid out
 * (`board.ts`), and the headers and validation words are the workbook's own catalogue, so the screen and the file say
 * the same thing. **The view is the address's**; the retries are this list's, one reducer (`board-retry.ts`), and the
 * export's outcome is said above the list. The export writes the board whole (FR-201) and refuses it whole where a client
 * could not be read, so a board missing one is never saved as complete.
 */
export function BoardList({ clients, view }: { readonly clients: readonly BoardClient[]; readonly view: BoardView }) {
  const t = useTranslations(BOARD_MESSAGES);
  const tWords = useTranslations(BOARD_SHARED_MESSAGES);
  const format = useFormatter();
  const router = useRouter();
  const [, startNavigation] = useTransition();
  const [, startRetry] = useTransition();
  const [retry, dispatch] = useReducer(boardRetryReducer, INITIAL_BOARD_RETRY);
  const workbook = useWorkbookExport(saveBoard);

  const shape = useMemo(() => boardShape({ clients, retried: retry.retried }), [clients, retry.retried]);
  const page = useMemo(() => applyBoardView({ lines: shape.lines, view }), [shape.lines, view]);

  const setView = useCallback(
    (next: Partial<BoardView>) => {
      const query = boardViewQuery({ ...view, ...next, ...(next.page === undefined ? { page: 1 } : {}) });
      startNavigation(() => router.push(withQuery(ROUTES.CLIENT_BOARD, query)));
    },
    [router, view],
  );
  const clearFilters = useCallback(
    () => setView({ client: BOARD_FILTER_ANY, validation: BOARD_FILTER_ANY, overdue: BOARD_FILTER_ANY, q: '' }),
    [setView],
  );

  const retryClient = useCallback((clientOrganizationId: string) => {
    dispatch({ type: BOARD_RETRY_EVENT.STARTED, clientOrganizationId });
    startRetry(async () => {
      const outcome = await answerOrUnreachable(retryBoardClientAction({ clientOrganizationId }));
      dispatch({
        type: BOARD_RETRY_EVENT.SETTLED,
        clientOrganizationId,
        client: outcome.status === API_OUTCOME.Ok ? outcome.value : null,
      });
    });
  }, []);

  const columns = useMemo<DataTableColumn<BoardLine, BoardColumnKey>[]>(
    () => [
      {
        key: BOARD_COLUMN.CLIENT,
        header: tWords('column.client'),
        cell: (line) => <span className={styles.name}>{line.clientName ?? t('unnamed')}</span>,
      },
      {
        key: BOARD_COLUMN.ENTITY,
        header: tWords('column.entity'),
        // Russian's *Отчитывающаяся организация* is wider than most of the names beneath it, as its *Статус проверки*
        // is than any of the pills.
        size: COLUMN_SIZE.WRAP,
        cell: (line) => <span>{line.entityName}</span>,
      },
      {
        key: BOARD_COLUMN.PERIOD,
        header: tWords('column.period'),
        size: COLUMN_SIZE.FIT,
        cell: (line) => (
          <span>
            {dateRange({
              format,
              from: calendarDay(line.periodStart),
              to: calendarDay(line.periodEnd),
              as: 'calendarShort',
            })}
          </span>
        ),
      },
      {
        key: BOARD_COLUMN.DUE,
        header: tWords('column.due_date'),
        size: COLUMN_SIZE.FIT,
        cell: (line) => (
          <span>{line.dueDate === null ? t('noDue') : format.dateTime(calendarDay(line.dueDate), 'calendarShort')}</span>
        ),
      },
      {
        key: BOARD_COLUMN.DAYS,
        header: tWords('column.days_remaining'),
        size: COLUMN_SIZE.FIT,
        cell: (line) =>
          line.daysRemaining === null ? (
            <span>{t('noDue')}</span>
          ) : isOverdue(line) ? (
            <span className={styles.overdue}>{t('overdue', { count: -line.daysRemaining })}</span>
          ) : (
            <span>{t('days', { count: line.daysRemaining })}</span>
          ),
      },
      {
        key: BOARD_COLUMN.COMPLETION,
        header: tWords('column.completion'),
        size: COLUMN_SIZE.FIT,
        cell: (line) =>
          line.completionPercent === null ? (
            <span className={styles.quiet}>{t('noCompletion')}</span>
          ) : (
            <CompletionPercent percent={line.completionPercent} />
          ),
      },
      {
        key: BOARD_COLUMN.VALIDATION,
        header: tWords('column.validation'),
        size: COLUMN_SIZE.WRAP,
        cell: (line) => (
          <StatusChip meaning={VALIDATION_MEANING[line.validation]}>{tWords(`validation.${line.validation}`)}</StatusChip>
        ),
      },
      {
        key: BOARD_COLUMN.ACTIONS,
        header: t('actionsColumn'),
        size: COLUMN_SIZE.FIT,
        cell: (line) => (
          <BoardRowEnter clientOrganizationId={line.clientOrganizationId} client={line.clientName ?? t('unnamed')} />
        ),
      },
    ],
    [format, t, tWords],
  );

  return (
    <>
      <BoardClientsMissing clients={shape.missing} retry={retry} onRetryAction={retryClient} />
      <BoardNothingGranted clients={shape.nothingGranted} />
      <WorkbookExportNotice
        workbook={workbook}
        ready={{ title: t('export.ready.title'), body: t('export.ready.body') }}
        unreachable={{ title: t('export.unreachable.title'), body: t('export.unreachable.body') }}
      />

      {/* Clients and no row between them: the notes above say why — nothing opened, or a read failed — and an empty card
          beneath them would contradict them. */}
      {shape.lines.length === 0 && shape.clients.length > 0 ? null : (
      <IndexView<BoardLine, BoardColumnKey>
        toolbar={
          <BoardToolbar
            search={<ListSearch value={view.q} label={t('searchLabel')} onSearchAction={(q) => setView({ q })} />}
            view={view}
            clients={shape.clients}
            action={<WorkbookExportButton workbook={workbook}>{t('export.action')}</WorkbookExportButton>}
            onViewChangeAction={setView}
          />
        }
        page={page}
        caption={t('caption')}
        columns={columns}
        rowKey={(line) => line.key}
        onPageChange={(next) => setView({ page: next })}
        onPageSizeChange={(size) => setView({ pageSize: toPageSize(size) })}
        empty={{
          // The board's first use is a firm no client has granted yet.
          firstUse: <BoardFirstUse />,
          filtered: <BoardNoMatch onClearAction={clearFilters} />,
        }}
      />
      )}
    </>
  );
}
