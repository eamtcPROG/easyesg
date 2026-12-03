'use client';

import type { BoardClient } from '@easyesg/contracts';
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
import { useCallback, useMemo, useReducer, useTransition } from 'react';
import { IndexView } from '@/shared/index-view';
import { ListSearch } from '@/shared/list-search';
import { Link, useRouter } from '@/i18n/navigation';
import { API_OUTCOME } from '@/lib/api-outcome';
import { calendarDay } from '@/lib/legal-date';
import { ROUTES, withQuery } from '@/lib/routes';
import { retryBoardClientAction } from '../actions/actions';
import {
  applyBoardView,
  BOARD_FILTER_ANY,
  boardShape,
  boardViewQuery,
  isOverdue,
  type BoardLine,
  type BoardView,
} from '../tools/board';
import { BOARD_RETRY_EVENT, boardRetryReducer, INITIAL_BOARD_RETRY } from '../tools/board-retry';
import { BOARD_MESSAGES, BOARD_SHARED_MESSAGES } from './board-messages';
import { BoardRowEnter } from './board-row-enter';
import { BoardToolbar } from './board-toolbar';
import styles from './board.module.css';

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

/** The shell asks for a sort; the board has one order (`board.ts`), so a change of it changes nothing. */
const FIXED_SORT = { column: BOARD_COLUMN.DAYS, direction: SORT_DIRECTION.ASCENDING } as const;
const KEEP_ORDER = (): void => undefined;

/**
 * S-42's list (task 118.3; UC-206, FR-200; `design_spec.md` S-42): one row per open period of each entity a client's
 * grant covers, the soonest deadline first, with the two notes the api's answer per client calls for — the clients whose
 * read failed, each with its own retry (§8.1's *partial*, D-15), and the clients whose grant opens nothing (182/148).
 *
 * **Every figure is the api's**: the days remaining, the completion and the validation word are its answer laid out
 * (`board.ts`), and the headers and validation words are the workbook's own catalogue, so the screen and the file say
 * the same thing. **The view is the address's**; the retries are this list's, one reducer (`board-retry.ts`).
 */
export function BoardList({ clients, view }: { readonly clients: readonly BoardClient[]; readonly view: BoardView }) {
  const t = useTranslations(BOARD_MESSAGES);
  const tWords = useTranslations(BOARD_SHARED_MESSAGES);
  const format = useFormatter();
  const router = useRouter();
  const [, startNavigation] = useTransition();
  const [, startRetry] = useTransition();
  const [retry, dispatch] = useReducer(boardRetryReducer, INITIAL_BOARD_RETRY);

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
      const outcome = await retryBoardClientAction({ clientOrganizationId });
      dispatch({
        type: BOARD_RETRY_EVENT.SETTLED,
        clientOrganizationId,
        client: outcome.status === API_OUTCOME.Ok ? outcome.value : null,
      });
    });
  }, []);

  const columns = useMemo<DataTableColumn<BoardLine, BoardColumnKey>[]>(() => {
    const day = (date: NonNullable<BoardLine['dueDate']>): string => format.dateTime(calendarDay(date), 'calendar');
    return [
      {
        key: BOARD_COLUMN.CLIENT,
        header: tWords('column.client'),
        cell: (line) => <span>{line.clientName ?? t('unnamed')}</span>,
      },
      { key: BOARD_COLUMN.ENTITY, header: tWords('column.entity'), cell: (line) => <span>{line.entityName}</span> },
      {
        key: BOARD_COLUMN.PERIOD,
        header: tWords('column.period'),
        cell: (line) => (
          <span className="t-numeric">{t('periodValue', { start: day(line.periodStart), end: day(line.periodEnd) })}</span>
        ),
      },
      {
        key: BOARD_COLUMN.DUE,
        header: tWords('column.due_date'),
        cell: (line) => <span className="t-numeric">{line.dueDate === null ? t('noDue') : day(line.dueDate)}</span>,
      },
      {
        key: BOARD_COLUMN.DAYS,
        header: tWords('column.days_remaining'),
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
        cell: (line) => (
          <span className="t-numeric">
            {line.completionPercent === null
              ? t('noCompletion')
              : t('completion', { percent: format.number(line.completionPercent / 100, 'percent') })}
          </span>
        ),
      },
      {
        key: BOARD_COLUMN.VALIDATION,
        header: tWords('column.validation'),
        cell: (line) => <span>{tWords(`validation.${line.validation}`)}</span>,
      },
      {
        key: BOARD_COLUMN.ACTIONS,
        header: t('actionsColumn'),
        size: COLUMN_SIZE.FIT,
        cell: (line) => (
          <BoardRowEnter clientOrganizationId={line.clientOrganizationId} client={line.clientName ?? t('unnamed')} />
        ),
      },
    ];
  }, [format, t, tWords]);

  return (
    <>
      {shape.missing.length === 0 ? null : (
        <Callout
          intent={CALLOUT_INTENT.WARNING}
          title={t('missing.title')}
          // Each client's retry is its own, in the list below the body.
          action={null}
        >
          <p>{t('missing.body')}</p>
          <ul className={styles.named}>
            {shape.missing.map((client) => {
              const name = client.clientName ?? t('unnamed');
              return (
                <li key={client.clientOrganizationId} className={styles.namedItem}>
                  <Button
                    variant={BUTTON_VARIANT.SECONDARY}
                    busy={retry.pending === client.clientOrganizationId}
                    disabled={retry.pending !== null && retry.pending !== client.clientOrganizationId}
                    onClick={() => retryClient(client.clientOrganizationId)}
                  >
                    {t('missing.retry', { client: name })}
                  </Button>
                  {retry.stillMissing.includes(client.clientOrganizationId) ? (
                    <span role="status">{t('missing.stillMissing', { client: name })}</span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Callout>
      )}
      <ListSearch value={view.q} label={t('searchLabel')} onSearchAction={(q) => setView({ q })} />
      <BoardToolbar view={view} clients={shape.clients} onViewChangeAction={setView} />
      {shape.nothingGranted.length === 0 ? null : (
        <Callout
          intent={CALLOUT_INTENT.INFO}
          title={t('nothingGranted.title')}
          // The client chooses what to open; there is nothing here for the firm to do.
          action={null}
        >
          <p>{t('nothingGranted.body')}</p>
          <ul className={styles.named}>
            {shape.nothingGranted.map((client) => (
              <li key={client.clientOrganizationId}>{client.clientName ?? t('unnamed')}</li>
            ))}
          </ul>
        </Callout>
      )}

      <IndexView<BoardLine, BoardColumnKey>
        page={page}
        caption={t('caption')}
        columns={columns}
        rowKey={(line) => line.key}
        sort={FIXED_SORT}
        onSortChange={KEEP_ORDER}
        onPageChange={(next) => setView({ page: next })}
        onPageSizeChange={(size) => setView({ pageSize: toPageSize(size) })}
        empty={{
          // The board's first use is a firm no client has granted yet. Where clients exist and no row does, the notes
          // above say why — nothing opened, or a read failed — and a second sentence beneath them would contradict them.
          firstUse:
            shape.clients.length === 0 ? (
              <EmptyState
                title={t('empty.firstUse.title')}
                action={
                  <Button asChild variant={BUTTON_VARIANT.SECONDARY}>
                    <Link href={ROUTES.CLIENTS}>{t('empty.firstUse.roster')}</Link>
                  </Button>
                }
              >
                {t('empty.firstUse.body')}
              </EmptyState>
            ) : null,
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
