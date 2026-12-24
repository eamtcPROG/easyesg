import type { OrganizationSupportAccessEntry } from '@easyesg/contracts';
import { useFormatter, useTranslations } from 'next-intl';
import { dateRange } from '@/lib/date-range';
import { supportAccessSpan } from '../../../tools/support-access-history';
import styles from '../../styles/access.module.css';
import { SUPPORT_GRANTS_MESSAGES } from '../shared/support-grants-messages';

/** A grant's day, or its days, and under them both its times; one never given has the moment it was asked for. */
export function SupportWhenCell({ entry }: { readonly entry: OrganizationSupportAccessEntry }) {
  const t = useTranslations(`${SUPPORT_GRANTS_MESSAGES}.times`);
  const format = useFormatter();
  const { from, to } = supportAccessSpan(entry);
  const clock = (instant: number) => format.dateTime(instant, 'clock');

  return (
    <span className={`${styles.lines} ${styles.figures}`}>
      <span>{to === null ? format.dateTime(from, 'short') : dateRange({ format, from: new Date(from), to: new Date(to), as: 'short' })}</span>
      <span className={styles.sub}>
        {to === null ? t('asked', { time: clock(from) }) : t('span', { from: clock(from), to: clock(to) })}
      </span>
    </span>
  );
}
