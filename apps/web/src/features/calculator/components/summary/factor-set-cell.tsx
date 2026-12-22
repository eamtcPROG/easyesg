'use client';

import { Clock } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { CALCULATOR_MESSAGES } from '../shared/calculator-messages';
import styles from '../styles/summary.module.css';

/** The factor set the figures are against, and when B3 last took its figures from these lines — or that it has not. */
export function FactorSetCell({
  label,
  lastUsedAt,
}: {
  readonly label: string;
  /** When the last run was recorded, epoch milliseconds (UTC), or `null` where none was. */
  readonly lastUsedAt: number | null;
}) {
  const t = useTranslations(`${CALCULATOR_MESSAGES}.summary`);
  const format = useFormatter();
  return (
    <div className={styles.cell}>
      <dt className={styles.label}>{t('factorSet')}</dt>
      <dd className={styles.figure}>{label}</dd>
      <dd className={styles.standing}>
        <Clock aria-hidden="true" />
        {lastUsedAt === null ? t('notYet') : t('lastUsed', { date: format.dateTime(new Date(lastUsedAt), 'long') })}
      </dd>
    </div>
  );
}
