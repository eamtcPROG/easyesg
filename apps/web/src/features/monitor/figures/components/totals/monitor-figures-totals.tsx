'use client';

import type { CombinedFigures } from '@easyesg/contracts';
import { COLUMN_ALIGN, COLUMN_SIZE, DataTable, ListCard, ListCardMessage, type DataTableColumn } from '@easyesg/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { useMemo, type ReactNode } from 'react';
import { totalLines, type TotalLine } from '../../tools/combined-figures';
import { figureText } from '../../tools/figure-text';
import { MONITOR_FIGURES_MESSAGES } from '../shared/monitor-figures-messages';
import styles from '../shared/monitor-figures.module.css';
import { MonitorFiguresFirstUse } from '../states/monitor-figures-first-use';
import { MonitorFiguresNoMatch } from '../states/monitor-figures-no-match';
import { MonitorFiguresNothingAdded } from '../states/monitor-figures-nothing-added';

const TOTAL_COLUMN = {
  FIGURE: 'figure',
  UNIT: 'unit',
  TOTAL: 'total',
  ROWS: 'rows',
  DRAFT_ROWS: 'draftRows',
  FROM_DRAFTS: 'fromDrafts',
} as const;

type TotalColumnKey = (typeof TOTAL_COLUMN)[keyof typeof TOTAL_COLUMN];

/**
 * S-48's *Totals* (FR-224 behaviours 2, 3; §12.5.6's task-250 row (7), (8)): per column and unit, the sum over **every**
 * row of the view — not a page of it — with how many clients it covers, how many of them are drafts and how much comes
 * from them; a figure that does not add up says so in place of a sum.
 *
 * **Added up before rounding, and the card says so** (task 293): the client list beside it rounds each figure, so its
 * column added by hand can differ from the total in the last place. **No pager** — the list is as long as the columns
 * chosen (UX-141).
 */
export function MonitorFiguresTotals({
  figures,
  toolbar,
  unitWord,
  onClearAction,
}: {
  readonly figures: CombinedFigures;
  readonly toolbar: ReactNode;
  readonly unitWord: (unit: string | null) => string;
  readonly onClearAction: () => void;
}) {
  const t = useTranslations(MONITOR_FIGURES_MESSAGES);
  const format = useFormatter();
  const lines = useMemo(() => totalLines(figures), [figures]);

  const columns = useMemo<DataTableColumn<TotalLine, TotalColumnKey>[]>(() => {
    const amount = (line: TotalLine, value: string | null) =>
      value === null ? (
        <span className={styles.muted}>{t('totals.notAdded')}</span>
      ) : (
        <span className={styles.amount}>{figureText({ value, places: line.places, kind: line.kind, format })}</span>
      );
    return [
      {
        key: TOTAL_COLUMN.FIGURE,
        header: t('totals.figure'),
        cell: (line) => <span className={styles.name}>{line.figure}</span>,
      },
      { key: TOTAL_COLUMN.UNIT, header: t('totals.unit'), size: COLUMN_SIZE.FIT, cell: (line) => <span>{unitWord(line.unit)}</span> },
      {
        key: TOTAL_COLUMN.TOTAL,
        header: t('totals.total'),
        size: COLUMN_SIZE.WRAP,
        align: COLUMN_ALIGN.END,
        cell: (line) => amount(line, line.value),
      },
      {
        key: TOTAL_COLUMN.ROWS,
        header: t('totals.rows'),
        size: COLUMN_SIZE.WRAP,
        align: COLUMN_ALIGN.END,
        cell: (line) => <span>{format.number(line.rows, 'integer')}</span>,
      },
      {
        key: TOTAL_COLUMN.DRAFT_ROWS,
        header: t('totals.draftRows'),
        size: COLUMN_SIZE.WRAP,
        align: COLUMN_ALIGN.END,
        cell: (line) => <span>{format.number(line.draftRows, 'integer')}</span>,
      },
      {
        key: TOTAL_COLUMN.FROM_DRAFTS,
        header: t('totals.fromDrafts'),
        size: COLUMN_SIZE.WRAP,
        align: COLUMN_ALIGN.END,
        cell: (line) => (line.fromDrafts === null ? null : amount(line, line.fromDrafts)),
      },
    ];
  }, [format, t, unitWord]);

  if (lines.length === 0) {
    return (
      <ListCard toolbar={toolbar}>
        <ListCardMessage>
          {figures.years.length === 0 ? (
            <MonitorFiguresFirstUse />
          ) : figures.rows.length === 0 ? (
            <MonitorFiguresNoMatch onClearAction={onClearAction} />
          ) : (
            <MonitorFiguresNothingAdded />
          )}
        </ListCardMessage>
      </ListCard>
    );
  }
  return (
    <ListCard toolbar={toolbar}>
      <DataTable<TotalLine, TotalColumnKey>
        caption={t('totals.caption')}
        columns={columns}
        rows={lines}
        rowKey={(line) => line.key}
      />
    </ListCard>
  );
}
