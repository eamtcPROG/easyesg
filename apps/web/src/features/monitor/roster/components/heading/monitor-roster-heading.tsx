import type { AccountMembership } from '@easyesg/contracts';
import { getTranslations } from 'next-intl/server';
import { administersMonitor } from '@/lib/membership';
import { MONITOR_ROSTER_MESSAGES } from '../../../shared/monitor-roster-messages';
import styles from '../shared/monitor-roster.module.css';

/**
 * S-44's heading (task 245.3), above whichever arm the section draws: the title, and a lede that says which roster the
 * reader holds — the Administrator's whole one, or an officer's, limited to the clients assigned to them
 * (`architecture.md` §12.5.6's task-245 row (12)).
 */
export async function MonitorRosterHeading({ membership }: { readonly membership: AccountMembership | null }) {
  const t = await getTranslations(MONITOR_ROSTER_MESSAGES);
  return (
    <hgroup>
      <h1 className={`t-heading-1 ${styles.title}`}>{t('title')}</h1>
      <p className={`t-body ${styles.lede}`}>{administersMonitor(membership) ? t('lede') : t('ledeOfficer')}</p>
    </hgroup>
  );
}
