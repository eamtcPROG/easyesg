'use client';

import type { CombinedFigures } from '@easyesg/contracts';
import { COLUMN_ALIGN, DataTable, type DataTableColumn } from '@easyesg/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { useId, useMemo } from 'react';
import { formatFigure } from '@/lib/figure-format';
import { columnName } from '../tools/combined-figures';
import { MONITOR_FIGURES_MESSAGES } from './monitor-figures-messages';
import styles from './monitor-figures.module.css';

/** One line of the totals: a column's sum in one unit. */
interface TotalLine {
  readonly key: string;
  readonly figure: string;
  readonly unit: string | null;
  readonly value: string | null;
  readonly rows: number;
  readonly draftRows: number;
  readonly fromDrafts: string | null;
}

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
 * S-48's totals beneath the table (FR-224 behaviours 2, 3; §12.5.6's task-250 row (7), (8)): per column and unit, the
 * sum over **every** row of the view — not the page — with how many rows it covers, how many of them are drafts and how
 * much comes from them; a figure that does not add up says so in place of a sum. A table of its own, as the workbook
 * writes it, rather than a footer row per unit inside the paged one.
 */
export function MonitorFiguresTotals({
  figures,
  unitWord,
}: {
  readonly figures: CombinedFigures;
  readonly unitWord: (unit: string | null) => string;
}) {
  const t = useTranslations(MONITOR_FIGURES_MESSAGES);
  const format = useFormatter();
  const headingId = useId();

  const lines = useMemo<readonly TotalLine[]>(
    () =>
      figures.columns.flatMap((column, index) =>
        (figures.totals[index] ?? []).map((total) => ({
          key: `${column.key}/${total.unit ?? ''}`,
          figure: columnName(column),
          ...total,
        })),
      ),
    [figures.columns, figures.totals],
  );

  const columns = useMemo<DataTableColumn<TotalLine, TotalColumnKey>[]>(() => {
    const amount = (value: string | null) =>
      value === null ? (
        <span className={styles.muted}>{t('totals.notAdded')}</span>
      ) : (
        <span className="t-numeric">{formatFigure({ value, places: undefined, format })}</span>
      );
    return [
      { key: TOTAL_COLUMN.FIGURE, header: t('totals.figure'), cell: (line) => <span>{line.figure}</span> },
      { key: TOTAL_COLUMN.UNIT, header: t('totals.unit'), cell: (line) => <span>{unitWord(line.unit)}</span> },
      { key: TOTAL_COLUMN.TOTAL, header: t('totals.total'), align: COLUMN_ALIGN.END, cell: (line) => amount(line.value) },
      {
        key: TOTAL_COLUMN.ROWS,
        header: t('totals.rows'),
        align: COLUMN_ALIGN.END,
        cell: (line) => <span className="t-numeric">{format.number(line.rows, 'integer')}</span>,
      },
      {
        key: TOTAL_COLUMN.DRAFT_ROWS,
        header: t('totals.draftRows'),
        align: COLUMN_ALIGN.END,
        cell: (line) => <span className="t-numeric">{format.number(line.draftRows, 'integer')}</span>,
      },
      {
        key: TOTAL_COLUMN.FROM_DRAFTS,
        header: t('totals.fromDrafts'),
        align: COLUMN_ALIGN.END,
        cell: (line) => (line.fromDrafts === null ? null : amount(line.fromDrafts)),
      },
    ];
  }, [format, t, unitWord]);

  if (lines.length === 0) return null;
  return (
    <section className={styles.totals} aria-labelledby={headingId}>
      <h2 id={headingId} className="t-heading-3">
        {t('totals.heading')}
      </h2>
      <DataTable<TotalLine, TotalColumnKey>
        caption={t('totals.caption')}
        columns={columns}
        rows={lines}
        rowKey={(line) => line.key}
      />
    </section>
  );
}
