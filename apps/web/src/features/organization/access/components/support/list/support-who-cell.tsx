import { SUPPORT_ACCESS_ORIGIN, type OrganizationSupportAccessEntry } from '@easyesg/contracts';
import { useTranslations } from 'next-intl';
import styles from '../../styles/access.module.css';
import { SUPPORT_GRANTS_MESSAGES } from '../shared/support-grants-messages';

/**
 * Whose grant it was and the reference it is known by: a member's, given with a request to support, or an operator's,
 * asked for with a reason the organization answered — which is said here, being why the reports were opened at all.
 */
export function SupportWhoCell({ entry }: { readonly entry: OrganizationSupportAccessEntry }) {
  const t = useTranslations(SUPPORT_GRANTS_MESSAGES);
  const reference = entry.ticketReference;

  return (
    <span className={`${styles.lines} ${styles.leadCell}`}>
      <span className={`${styles.personName} ${styles.anywhere}`}>{entry.requesterEmail ?? t('unknownPerson')}</span>
      <span className={styles.sub}>
        {entry.origin === SUPPORT_ACCESS_ORIGIN.SUPPORT_REQUEST
          ? t('withRequest', { reference })
          : t('operatorRequest', { reference })}
      </span>
      {entry.reason === null ? null : <span className={styles.sub}>{t('reason', { reason: entry.reason })}</span>}
    </span>
  );
}
