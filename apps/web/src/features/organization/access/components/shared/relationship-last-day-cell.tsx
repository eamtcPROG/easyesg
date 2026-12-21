import { RELATIONSHIP_STATE, type ClientAccessEntry, type MonitoringAccessEntry } from '@easyesg/contracts';
import { useFormatter, useTranslations } from 'next-intl';
import { calendarDay } from '@/lib/legal-date';
import styles from '../styles/access.module.css';
import { RELATIONSHIP_MESSAGES } from './relationship-messages';

/** A grant's last day, included, or that it has none; for a request not granted, that there is none to say. */
export function RelationshipLastDayCell({
  entry,
}: {
  readonly entry: Pick<ClientAccessEntry | MonitoringAccessEntry, 'state' | 'expiresOn'>;
}) {
  const t = useTranslations(RELATIONSHIP_MESSAGES);
  const format = useFormatter();

  if (entry.state !== RELATIONSHIP_STATE.ACTIVE) return <span className={styles.muted}>{t('notSet')}</span>;
  return entry.expiresOn === null
    ? t('noEnd')
    : format.dateTime(calendarDay(entry.expiresOn), 'calendarShort');
}
