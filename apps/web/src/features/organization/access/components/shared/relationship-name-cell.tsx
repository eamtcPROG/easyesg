import { RELATIONSHIP_STATE, type ClientAccessEntry, type MonitoringAccessEntry } from '@easyesg/contracts';
import { useFormatter, useTranslations } from 'next-intl';
import styles from '../styles/access.module.css';
import { RELATIONSHIP_MESSAGES } from './relationship-messages';

/** What the cell reads of either side's entry; the name is each side's own field. */
type Asked = Pick<ClientAccessEntry | MonitoringAccessEntry, 'state' | 'requester' | 'requestedAt' | 'stateChangedAt' | 'declineReason'>;

/**
 * A firm's or a monitoring organization's name, and under it who there asked and when — or, once it was answered no,
 * when that was and the reason the organization kept, which the other side never sees (OQ-26 (4)). A declined row has no
 * page of its own, so its reason stands here (project owner, 21 Dec 2026; FR-196 AC-2).
 *
 * In `shared/` because the advisor firms' table and the monitoring organizations' both have the column.
 */
export function RelationshipNameCell({ name, entry }: { readonly name: string; readonly entry: Asked }) {
  const t = useTranslations(RELATIONSHIP_MESSAGES);
  const format = useFormatter();
  const day = (instant: number) => format.dateTime(instant, 'short');

  return (
    <span className={`${styles.lines} ${styles.leadCell}`}>
      <span className={styles.personName}>{name}</span>
      {entry.state === RELATIONSHIP_STATE.DECLINED ? (
        <>
          <span className={styles.sub}>{t('declinedOn', { date: day(entry.stateChangedAt) })}</span>
          {entry.declineReason === null ? null : (
            <span className={styles.sub}>{t('reason', { reason: entry.declineReason })}</span>
          )}
        </>
      ) : (
        <span className={styles.sub}>
          {entry.requester === null
            ? t('askedUnknown', { date: day(entry.requestedAt) })
            : t('asked', { person: entry.requester.displayName, date: day(entry.requestedAt) })}
        </span>
      )}
    </span>
  );
}
