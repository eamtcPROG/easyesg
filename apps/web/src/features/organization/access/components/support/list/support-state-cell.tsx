import { SUPPORT_ACCESS_STATE, type OrganizationSupportAccessEntry } from '@easyesg/contracts';
import { StatusChip } from '@easyesg/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { EndControl } from '@/features/support-access/components/active/controls/end-control';
import { supportAccessMeaningOf } from '../../../tools/support-access-history';
import styles from '../../styles/access.module.css';
import { SUPPORT_GRANTS_MESSAGES } from '../shared/support-grants-messages';

/**
 * Where a grant stands. **A running one says how long is left and carries *End access***, the banner's own control: this
 * view is an Organization Administrator's, which is who may end it. Under the state rather than in a column of its own,
 * since at most one grant runs and the column would stand empty down the list.
 */
export function SupportStateCell({
  entry,
  now,
}: {
  readonly entry: OrganizationSupportAccessEntry;
  /** The server's clock, so what is left reads the same before and after the page wakes in the browser. */
  readonly now: Date;
}) {
  const t = useTranslations(SUPPORT_GRANTS_MESSAGES);
  const format = useFormatter();
  const running = entry.state === SUPPORT_ACCESS_STATE.ACTIVE;

  return (
    <span className={styles.stateAct}>
      <StatusChip meaning={supportAccessMeaningOf(entry.state)}>{t(`states.${entry.state}`)}</StatusChip>
      {running && entry.expiresAt !== null ? (
        <span className={styles.sub}>{t('times.left', { left: format.relativeTime(entry.expiresAt, now) })}</span>
      ) : null}
      {running ? <EndControl requestId={entry.id} /> : null}
    </span>
  );
}
