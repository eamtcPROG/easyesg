'use client';

import { SHARED_REPORT_STATE, type CombinedFigures, type FigureRow } from '@easyesg/contracts';
import {
  COLUMN_ALIGN,
  COLUMN_SIZE,
  StatusChip,
  STATUS_MEANING,
  toPageSize,
  type DataTableColumn,
  type DataTableSort,
} from '@easyesg/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { useMemo, type ReactNode } from 'react';
import { formatFigure } from '@/lib/figure-format';
import { IndexView } from '@/shared/index-view';
import {
  CLIENT_SORT,
  applyFiguresView,
  columnName,
  columnUnit,
  type FiguresView,
} from '../../tools/combined-figures';
import { figureText } from '../../tools/figure-text';
import { MONITOR_FIGURES_MESSAGES } from '../shared/monitor-figures-messages';
import styles from '../shared/monitor-figures.module.css';
import { MonitorFiguresFirstUse } from '../states/monitor-figures-first-use';
import { MonitorFiguresNoMatch } from '../states/monitor-figures-no-match';

/** The source's column — never sortable, a word per row. */
const FROM_COLUMN = 'from' as const;

/**
 * S-48's *By client* (task 250.2; FR-224; UC-229; `design_spec.md` S-48), the Index skeleton S-47 is: a row per named
 * request of the year, its client, **whether its figures are a draft's or a filed report's**, and a column per figure —
 * its unit in the heading where every row holds the one unit, beside each figure where they do not (§12.5.6's task-250
 * row (6)). The client's name and every figure sort either way, the order in the address (UX-4) and the figures compared
 * exactly; the page is cut here, the api answering every row of the year.
 *
 * **A heading takes as many lines as it needs** (task 293), a figure's name being several times wider than the figure:
 * the seven default columns stand in one table at `wide`, with nothing to scroll sideways.
 */
export function MonitorFiguresTable({
  figures,
  view,
  toolbar,
  unitWord,
  onViewChangeAction,
  onClearAction,
}: {
  readonly figures: CombinedFigures;
  readonly view: FiguresView;
  readonly toolbar: ReactNode;
  readonly unitWord: (unit: string | null) => string;
  readonly onViewChangeAction: (next: Partial<FiguresView>) => void;
  readonly onClearAction: () => void;
}) {
  const t = useTranslations(MONITOR_FIGURES_MESSAGES);
  const format = useFormatter();
  const page = useMemo(() => applyFiguresView({ figures, view }), [figures, view]);

  const columns = useMemo<DataTableColumn<FigureRow, string>[]>(
    () => [
      {
        key: CLIENT_SORT,
        header: t('table.client'),
        sortable: true,
        cell: (row) => <span className={styles.name}>{row.clientName}</span>,
      },
      {
        key: FROM_COLUMN,
        header: t('table.from'),
        size: COLUMN_SIZE.WRAP,
        cell: (row) => (
          <StatusChip
            meaning={row.figuresFrom === SHARED_REPORT_STATE.FILED ? STATUS_MEANING.DONE : STATUS_MEANING.INACTIVE}
          >
            {t(`from.${row.figuresFrom}`)}
          </StatusChip>
        ),
      },
      ...figures.columns.map((column, index): DataTableColumn<FigureRow, string> => {
        const unit = columnUnit({ column, rows: figures.rows, index });
        const name = columnName(column);
        return {
          key: column.key,
          // Plain text — it is the sort control's name too.
          header: unit === null || unit === undefined ? name : t('table.withUnit', { figure: name, unit: unitWord(unit) }),
          sortable: true,
          size: COLUMN_SIZE.WRAP,
          align: COLUMN_ALIGN.END,
          cell: (row) => {
            const figure = row.figures[index] ?? null;
            if (figure === null) return <span className={styles.muted}>{t('table.none')}</span>;
            return (
              <span className={styles.figure}>
                <span className={styles.amount}>
                  {figureText({ value: figure.value, places: figure.places, kind: column.kind, format })}
                  {unit === undefined && figure.unit !== null ? ` ${unitWord(figure.unit)}` : null}
                </span>
                {figure.reported === null ? null : (
                  <span className={`t-caption ${styles.muted}`}>
                    {t('table.reported', {
                      // As the client typed it, every digit: it is what they reported, not what this table works out.
                      amount: `${formatFigure({ value: figure.reported.value, places: undefined, format })} ${unitWord(figure.reported.unit)}`.trim(),
                    })}
                  </span>
                )}
              </span>
            );
          },
        };
      }),
    ],
    [figures.columns, figures.rows, format, t, unitWord],
  );

  return (
    <IndexView<FigureRow, string>
      toolbar={toolbar}
      page={page}
      caption={figures.year === null ? t('caption') : t('captionYear', { year: String(figures.year) })}
      columns={columns}
      rowKey={(row) => row.requestId}
      sort={view.sort}
      onSortChange={(sort: DataTableSort<string>) => onViewChangeAction({ sort })}
      onPageChange={(next) => onViewChangeAction({ page: next })}
      onPageSizeChange={(size) => onViewChangeAction({ pageSize: toPageSize(size) })}
      empty={{
        firstUse: <MonitorFiguresFirstUse />,
        filtered: <MonitorFiguresNoMatch onClearAction={onClearAction} />,
      }}
    />
  );
}
