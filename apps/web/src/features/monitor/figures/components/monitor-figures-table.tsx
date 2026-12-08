'use client';

import type { CombinedFigures, FigureRow } from '@easyesg/contracts';
import {
  Button,
  BUTTON_VARIANT,
  COLUMN_ALIGN,
  EmptyState,
  toPageSize,
  type DataTableColumn,
  type DataTableSort,
} from '@easyesg/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { useCallback, useMemo, useState, useTransition } from 'react';
import { Link, useRouter } from '@/i18n/navigation';
import { formatFigure } from '@/lib/figure-format';
import { ROUTES, withQuery } from '@/lib/routes';
import { unitWords } from '@/lib/unit-words';
import { IndexView } from '@/shared/index-view';
import { ListSearch } from '@/shared/list-search';
import {
  CLIENT_SORT,
  FROM_FILTER_ANY,
  applyFiguresView,
  columnName,
  columnUnit,
  figuresViewQuery,
  type FiguresView,
} from '../tools/combined-figures';
import { MonitorFiguresColumns } from './monitor-figures-columns';
import { MONITOR_FIGURES_MESSAGES } from './monitor-figures-messages';
import { MonitorFiguresToolbar } from './monitor-figures-toolbar';
import { MonitorFiguresTotals } from './monitor-figures-totals';
import styles from './monitor-figures.module.css';

/** The source's column — never sortable, a word per row. */
const FROM_COLUMN = 'from' as const;

/**
 * S-48's table (task 250.2; FR-224; UC-229, UC-232; `design_spec.md` S-48), the Index skeleton S-47 is: a row per named
 * request of the year, its client, **whether its figures are a draft's or a filed report's**, and a column per figure —
 * its unit in the header where every row holds the one unit, beside each figure where they do not (§12.5.6's task-250
 * row (6)) — then the totals beneath. The client's name and every figure sort either way, the order in the address
 * (UX-4) and the figures compared exactly; the page is cut here, the api answering every row of the year.
 */
export function MonitorFiguresTable({ figures, view }: { readonly figures: CombinedFigures; readonly view: FiguresView }) {
  const t = useTranslations(MONITOR_FIGURES_MESSAGES);
  const tUnit = useTranslations('organization.wizard.field.units');
  const format = useFormatter();
  const router = useRouter();
  const [, startNavigation] = useTransition();
  const [choosing, setChoosing] = useState(false);
  const page = useMemo(() => applyFiguresView({ figures, view }), [figures, view]);

  const unitWord = useMemo(() => {
    const words = unitWords(tUnit);
    // A code the platform words — a quantity's — reads as its symbol; a currency's code reads as itself.
    return (unit: string | null): string => (unit === null ? '' : (words[unit] ?? unit));
  }, [tUnit]);

  const setView = useCallback(
    (next: Partial<FiguresView>) => {
      // Any change but the page's resets it: page 3 of a list that just became one page long reads as *no matches*.
      const query = figuresViewQuery({ ...view, ...next, ...(next.page === undefined ? { page: 1 } : {}) });
      startNavigation(() => router.push(withQuery(ROUTES.MONITOR_FIGURES, query)));
    },
    [router, view],
  );
  const clearFilters = useCallback(() => setView({ from: FROM_FILTER_ANY, q: '' }), [setView]);
  const closeColumns = useCallback(() => setChoosing(false), []);
  const applyColumns = useCallback(
    (columns: readonly string[]) => {
      setChoosing(false);
      setView({ columns });
    },
    [setView],
  );

  const columns = useMemo<DataTableColumn<FigureRow, string>[]>(
    () => [
      {
        key: CLIENT_SORT,
        header: t('table.client'),
        sortable: true,
        cell: (row) => <span>{row.clientName}</span>,
      },
      {
        key: FROM_COLUMN,
        header: t('table.from'),
        cell: (row) => <span className={styles.muted}>{t(`from.${row.figuresFrom}`)}</span>,
      },
      ...figures.columns.map((column, index): DataTableColumn<FigureRow, string> => {
        const unit = columnUnit({ rows: figures.rows, index });
        const name = columnName(column);
        return {
          key: column.key,
          // Plain text — it is the sort control's name too.
          header: unit === null || unit === undefined ? name : t('table.withUnit', { figure: name, unit: unitWord(unit) }),
          sortable: true,
          align: COLUMN_ALIGN.END,
          cell: (row) => {
            const figure = row.figures[index] ?? null;
            if (figure === null) return <span className={styles.muted}>{t('table.none')}</span>;
            return (
              <span className={styles.figure}>
                <span className="t-numeric">
                  {formatFigure({ value: figure.value, places: undefined, format })}
                  {unit === undefined && figure.unit !== null ? ` ${unitWord(figure.unit)}` : null}
                </span>
                {figure.reported === null ? null : (
                  <span className={`t-caption ${styles.muted}`}>
                    {t('table.reported', {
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
    <>
      <p className={`t-body ${styles.sibling}`}>
        <Link href={ROUTES.MONITOR_PROGRESS}>{t('toProgress')}</Link>
      </p>
      <ListSearch value={view.q} label={t('searchLabel')} onSearchAction={(q) => setView({ q })} />
      <MonitorFiguresToolbar
        view={view}
        years={figures.years}
        year={figures.year}
        onViewChangeAction={setView}
        onColumnsAction={() => setChoosing(true)}
      />

      <IndexView<FigureRow, string>
        page={page}
        caption={figures.year === null ? t('caption') : t('captionYear', { year: String(figures.year) })}
        columns={columns}
        rowKey={(row) => row.requestId}
        sort={view.sort}
        onSortChange={(sort: DataTableSort<string>) => setView({ sort })}
        onPageChange={(next) => setView({ page: next })}
        onPageSizeChange={(size) => setView({ pageSize: toPageSize(size) })}
        empty={{
          firstUse: (
            <EmptyState
              title={t('empty.firstUse.title')}
              action={
                <Button asChild variant={BUTTON_VARIANT.SECONDARY}>
                  <Link href={ROUTES.MONITOR_PROGRESS}>{t('empty.firstUse.action')}</Link>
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
      <MonitorFiguresTotals figures={figures} unitWord={unitWord} />
      {choosing ? (
        <MonitorFiguresColumns
          open
          shown={figures.columns}
          offered={figures.offered}
          onCloseAction={closeColumns}
          onApplyAction={applyColumns}
        />
      ) : null}
    </>
  );
}
