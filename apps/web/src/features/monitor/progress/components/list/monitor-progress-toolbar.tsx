'use client';

import { Button, ListToolbar, Select } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import type { WorkbookExport } from '@/shared/use-workbook-export';
import { MonitorExportButton } from '../../../shared/monitor-export-button';
import { STATE_FILTERS, type ProgressView, type StateFilter } from '../../tools/progress-board';
import { PROGRESS_PANEL } from '../../tools/reminder';
import { MONITOR_PROGRESS_MESSAGES } from '../shared/monitor-progress-messages';
import styles from '../shared/monitor-progress.module.css';
import { useProgressPanel } from '../shared/use-progress-panel';

/**
 * S-47's toolbar (§4.6; `design_spec.md` §5.1's S-47 row): the search, the state facet, and at the row's end *Export to Excel* —
 * which writes the board whole, every row the reader may see, whatever the facet and the search hold here (§12.5.6's
 * task-250 row (9)). **Before it, *Send a reminder*** (task 251.2; FR-228), only while a row may be reminded — the api's
 * `remindable`, never this screen's reading of the state.
 */
export function MonitorProgressToolbar({
  search,
  view,
  workbook,
  remindable,
  onViewChangeAction,
}: {
  readonly search: ReactNode;
  readonly view: ProgressView;
  readonly workbook: WorkbookExport;
  /** Whether *Send a reminder* is offered: a row the reader sees may be reminded now. */
  readonly remindable: boolean;
  readonly onViewChangeAction: (next: Partial<ProgressView>) => void;
}) {
  const t = useTranslations(MONITOR_PROGRESS_MESSAGES);
  const { openPanel } = useProgressPanel();

  return (
    <ListToolbar
      search={search}
      filters={
        <Select
          label={t('filter.state')}
          value={view.state}
          onValueChange={(next) => onViewChangeAction({ state: next as StateFilter })}
          options={STATE_FILTERS.map((option) => ({ value: option, label: t(`filter.${option}`) }))}
        />
      }
      action={
        <div className={styles.toolbarEnd}>
          {remindable ? (
            <Button type="button" onClick={() => openPanel(PROGRESS_PANEL.REMIND)}>
              {t('remind')}
            </Button>
          ) : null}
          <MonitorExportButton workbook={workbook} />
        </div>
      }
    />
  );
}
