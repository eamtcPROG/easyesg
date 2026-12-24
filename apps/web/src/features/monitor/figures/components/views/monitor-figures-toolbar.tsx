'use client';

import { Button, BUTTON_VARIANT, ListToolbar, Select } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { FROM_FILTERS, type FiguresView, type FromFilter } from '../../tools/combined-figures';
import { MONITOR_FIGURES_MESSAGES } from '../shared/monitor-figures-messages';
import styles from '../shared/monitor-figures.module.css';

/**
 * S-48's toolbar (§4.6; `design_spec.md` §5.1's S-48 row), over both of its views: the search, the year — one at a time,
 * the latest by default — and the figures' source, then *Columns…*, and at the row's end *Export to Excel*, which writes
 * the table this view shows, its totals included (§12.5.6's task-250 row (9)).
 */
export function MonitorFiguresToolbar({
  search,
  view,
  years,
  year,
  exportButton,
  onViewChangeAction,
  onColumnsAction,
}: {
  readonly search: ReactNode;
  readonly view: FiguresView;
  readonly years: readonly number[];
  readonly year: number | null;
  /** The export's button, whose outcome the views say above themselves. */
  readonly exportButton: ReactNode;
  readonly onViewChangeAction: (next: Partial<FiguresView>) => void;
  readonly onColumnsAction: () => void;
}) {
  const t = useTranslations(MONITOR_FIGURES_MESSAGES);

  return (
    <ListToolbar
      search={search}
      filters={
        <>
          {year === null ? null : (
            <Select
              label={t('filter.year')}
              value={String(year)}
              onValueChange={(next) => onViewChangeAction({ year: Number(next) })}
              // A year is text, never a number ICU would separate.
              options={years.map((option) => ({ value: String(option), label: String(option) }))}
            />
          )}
          <div className={styles.fromFilter}>
            <Select
              label={t('filter.from')}
              value={view.from}
              onValueChange={(next) => onViewChangeAction({ from: next as FromFilter })}
              options={FROM_FILTERS.map((option) => ({ value: option, label: t(`filter.${option}`) }))}
            />
          </div>
        </>
      }
      action={
        <div className={styles.toolbarEnd}>
          <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={onColumnsAction}>
            {t('columns.open')}
          </Button>
          {exportButton}
        </div>
      }
    />
  );
}
