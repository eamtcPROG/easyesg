import type { MonitoringAccessEntry } from '@easyesg/contracts';
import { useTranslations } from 'next-intl';
import { requestCounts } from '../../../tools/monitoring-access';
import styles from '../../styles/access.module.css';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';

/** How many reports a monitoring organization has asked for and how many of them were named in answer, or that it has asked for none. */
export function MonitorReportsCell({ entry }: { readonly entry: MonitoringAccessEntry }) {
  const t = useTranslations(MONITOR_ACCESS_MESSAGES);
  const { asked, named } = requestCounts(entry);

  if (asked === 0) return <span className={styles.muted}>{t('reportsNone')}</span>;
  return t('reportsCount', { asked, named });
}
