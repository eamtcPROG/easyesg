import type { OrganizationSupportAccessEntry } from '@easyesg/contracts';
import { useTranslations } from 'next-intl';
import styles from '../../styles/access.module.css';
import { SUPPORT_GRANTS_MESSAGES } from '../shared/support-grants-messages';

/** What a grant opens: every report, for an operator's request, or the one report a grant given with a request names. */
export function SupportScopeCell({ entry }: { readonly entry: OrganizationSupportAccessEntry }) {
  const t = useTranslations(`${SUPPORT_GRANTS_MESSAGES}.scope`);
  const report = entry.report;

  if (report === null) return t('every');
  if (report.entityName === null || report.fiscalYear === null) return t('unnamed');
  return (
    <span className={styles.lines}>
      <span>{report.entityName}</span>
      <span className={styles.sub}>{t('year', { year: String(report.fiscalYear) })}</span>
    </span>
  );
}
