'use client';

import type { FigureColumn } from '@easyesg/contracts';
import { Button, BUTTON_VARIANT, Checkbox, Dialog } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { columnName, columnsWith } from '../../tools/combined-figures';
import { MONITOR_FIGURES_MESSAGES } from '../shared/monitor-figures-messages';
import styles from '../shared/monitor-figures.module.css';

/**
 * S-48's *Columns…* (FR-224 behaviour 1; `design_spec.md` S-48): every numeric figure the reader may show, in the
 * standard's order, ticked where shown. **The choice is a draft until applied**, so a reader ticking five figures reads
 * the table once rather than five times; applied, the columns go into the address (UX-4) and the table is read again.
 * Opened from the toolbar, its open flag the list's own — nothing else moves with it.
 */
export function MonitorFiguresColumns({
  open,
  shown,
  offered,
  onCloseAction,
  onApplyAction,
}: {
  readonly open: boolean;
  readonly shown: readonly FigureColumn[];
  readonly offered: readonly FigureColumn[];
  readonly onCloseAction: () => void;
  readonly onApplyAction: (columns: readonly string[]) => void;
}) {
  const t = useTranslations(MONITOR_FIGURES_MESSAGES);
  const tDialog = useTranslations('chrome.dialog');
  // The draft starts from the columns shown each time the dialogue opens: it is mounted only while open.
  const [chosen, setChosen] = useState<readonly FigureColumn[]>(shown);

  return (
    <Dialog
      open={open}
      onClose={onCloseAction}
      title={t('columns.heading')}
      description={t('columns.intro')}
      closeLabel={tDialog('close')}
      footer={
        <>
          <Button type="button" variant={BUTTON_VARIANT.SUBTLE} onClick={onCloseAction}>
            {t('columns.cancel')}
          </Button>
          <Button type="button" disabled={chosen.length === 0} onClick={() => onApplyAction(chosen.map((column) => column.key))}>
            {t('columns.apply')}
          </Button>
        </>
      }
    >
      <fieldset className={styles.choices}>
        <legend className="t-label">{t('columns.legend')}</legend>
        {offered.map((column) => (
          <Checkbox
            key={column.key}
            label={columnName(column)}
            checked={chosen.some((held) => held.key === column.key)}
            onChange={(event) => {
              const on = event.currentTarget.checked;
              const keys = columnsWith({ shown: chosen, offered, key: column.key, on });
              setChosen(offered.filter((candidate) => keys.includes(candidate.key)));
            }}
          />
        ))}
      </fieldset>
    </Dialog>
  );
}
