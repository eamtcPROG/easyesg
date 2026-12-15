'use client';

import type { ProgressCounts } from '@easyesg/contracts';
import { useTranslations } from 'next-intl';
import { PROGRESS_STATES } from '../../tools/progress-board';
import { MONITOR_PROGRESS_MESSAGES } from '../shared/monitor-progress-messages';
import styles from '../shared/monitor-progress.module.css';

/**
 * S-47's counts (FR-223 behaviour 3; `design_spec.md` S-47): how many requests stand in each of the five places, over
 * every row the reader may see — the api's counts, which a search or a facet below does not move. A description list, so
 * each figure is read with its state.
 */
export function MonitorProgressCounts({ counts }: { readonly counts: ProgressCounts }) {
  const t = useTranslations(MONITOR_PROGRESS_MESSAGES);
  return (
    <dl className={styles.counts} aria-label={t('counts.label')}>
      {PROGRESS_STATES.map((state) => (
        <div key={state} className={styles.count}>
          <dt className="t-caption">{t(`state.${state}`)}</dt>
          <dd className={`t-heading-2 t-numeric ${styles.countValue}`}>{counts[state]}</dd>
        </div>
      ))}
    </dl>
  );
}
