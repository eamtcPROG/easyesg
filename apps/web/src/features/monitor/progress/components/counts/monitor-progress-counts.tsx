'use client';

import type { ProgressCounts } from '@easyesg/contracts';
import { FigureTile } from '@easyesg/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { PROGRESS_STATES, STATE_MEANING } from '../../tools/progress-board';
import { MONITOR_PROGRESS_MESSAGES } from '../shared/monitor-progress-messages';
import styles from '../shared/monitor-progress.module.css';

/**
 * S-47's counts (FR-223 behaviour 3; `design_spec.md` S-47): how many requests stand in each of the five places, over
 * every row the reader may see — the api's counts, which a search or a facet below does not move.
 *
 * **Each tile in its state's colours** (task 293), the table's pills', at nought as at any other count: the colour says
 * which state, never how bad it is, and the words say it first (UX-102).
 */
export function MonitorProgressCounts({ counts }: { readonly counts: ProgressCounts }) {
  const t = useTranslations(MONITOR_PROGRESS_MESSAGES);
  const format = useFormatter();
  return (
    <ul className={styles.counts} aria-label={t('counts.label')}>
      {PROGRESS_STATES.map((state) => (
        <li key={state}>
          <FigureTile
            label={t(`state.${state}`)}
            figure={format.number(counts[state], 'integer')}
            meaning={STATE_MEANING[state]}
          />
        </li>
      ))}
    </ul>
  );
}
