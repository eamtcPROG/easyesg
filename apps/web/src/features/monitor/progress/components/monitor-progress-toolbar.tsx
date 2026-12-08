'use client';

import { Select } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { WorkbookExport } from '../../shared/workbook-export';
import {
  PROGRESS_EXPORT_NAME,
  PROGRESS_EXPORT_PATH,
  STATE_FILTERS,
  type ProgressView,
  type StateFilter,
} from '../tools/progress-board';
import { MONITOR_PROGRESS_MESSAGES } from './monitor-progress-messages';
import styles from './monitor-progress.module.css';

/**
 * S-47's filter row (§4.6; `design_spec.md` §5.1's S-47 row): the state facet, and at the row's end *Export to Excel* —
 * which writes the board whole, every row the reader may see, whatever the facet and the search hold here (§12.5.6's
 * task-250 row (9)).
 */
export function MonitorProgressToolbar({
  view,
  onViewChangeAction,
}: {
  readonly view: ProgressView;
  readonly onViewChangeAction: (next: Partial<ProgressView>) => void;
}) {
  const t = useTranslations(MONITOR_PROGRESS_MESSAGES);

  return (
    <div className={styles.toolbar}>
      <div className={styles.filters}>
        <Select
          label={t('filter.state')}
          value={view.state}
          onValueChange={(next) => onViewChangeAction({ state: next as StateFilter })}
          options={STATE_FILTERS.map((option) => ({ value: option, label: t(`filter.${option}`) }))}
        />
      </div>
      <WorkbookExport path={PROGRESS_EXPORT_PATH} fallbackName={PROGRESS_EXPORT_NAME} />
    </div>
  );
}
