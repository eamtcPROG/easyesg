'use client';

import { Button, BUTTON_VARIANT, Select } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { WorkbookExport } from '../../../shared/workbook-export';
import {
  FIGURES_EXPORT_NAME,
  FROM_FILTERS,
  figuresExportPath,
  type FiguresView,
  type FromFilter,
} from '../../tools/combined-figures';
import { MONITOR_FIGURES_MESSAGES } from '../shared/monitor-figures-messages';
import styles from '../shared/monitor-figures.module.css';

/**
 * S-48's filter row (§4.6; `design_spec.md` §5.1's S-48 row): the year — one at a time, the latest by default — and the
 * figures' source, then *Columns…*, and at the row's end *Export to Excel*, which writes the table this view shows, its
 * totals included (§12.5.6's task-250 row (9)).
 */
export function MonitorFiguresToolbar({
  view,
  years,
  year,
  onViewChangeAction,
  onColumnsAction,
}: {
  readonly view: FiguresView;
  readonly years: readonly number[];
  readonly year: number | null;
  readonly onViewChangeAction: (next: Partial<FiguresView>) => void;
  readonly onColumnsAction: () => void;
}) {
  const t = useTranslations(MONITOR_FIGURES_MESSAGES);

  return (
    <div className={styles.toolbar}>
      <div className={styles.filters}>
        {year === null ? null : (
          <Select
            label={t('filter.year')}
            value={String(year)}
            onValueChange={(next) => onViewChangeAction({ year: Number(next) })}
            // A year is text, never a number ICU would separate.
            options={years.map((option) => ({ value: String(option), label: String(option) }))}
          />
        )}
        <Select
          label={t('filter.from')}
          value={view.from}
          onValueChange={(next) => onViewChangeAction({ from: next as FromFilter })}
          options={FROM_FILTERS.map((option) => ({ value: option, label: t(`filter.${option}`) }))}
        />
        <Button type="button" variant={BUTTON_VARIANT.SECONDARY} className={styles.toolbarButton} onClick={onColumnsAction}>
          {t('columns.open')}
        </Button>
      </div>
      <WorkbookExport path={figuresExportPath(view)} fallbackName={FIGURES_EXPORT_NAME} />
    </div>
  );
}
