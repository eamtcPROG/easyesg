import { RELATIONSHIP_STATE, type MonitoringAccessEntry } from '@easyesg/contracts';
import { StatusChip } from '@easyesg/ui';
import { getFormatter, getTranslations } from 'next-intl/server';
import { calendarDay } from '@/lib/legal-date';
import { relationshipMeaningOf } from '../../../tools/advisor-access';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';
import styles from '../../styles/access.module.css';
import { MonitorEntryActions } from './monitor-entry-actions';
import { MonitorRequestItem } from './monitor-request-item';

/**
 * One monitoring organization on S-16's *Monitoring access* (task 246.2; FR-220 behaviour 2): who there asked and when,
 * its state, and what that state means here — **granted access names the report it may read, its last day and the
 * officers able to open it today** (the monitor's administrators and each officer whose limit names this organization
 * or who has none, read inside the monitor's query), a decline its day and the reason the organization kept.
 *
 * **Since task 247 granted access lists the organization's open report requests** (FR-222), each with the report named
 * in answer or *awaiting your answer*; until a report is named, granted access opens nothing (`architecture.md`
 * §12.5.6's task-246 row (3), task-247 row (4)).
 */
export async function MonitorAccessEntry({ entry }: { readonly entry: MonitoringAccessEntry }) {
  const [t, format] = await Promise.all([getTranslations(MONITOR_ACCESS_MESSAGES), getFormatter()]);
  const day = (instant: number) => format.dateTime(instant, 'long');

  return (
    <article className={styles.grantBody}>
      <div className={styles.grantHead}>
        <p className={`t-body ${styles.grantTitle}`}>{entry.monitorName}</p>
        <StatusChip meaning={relationshipMeaningOf(entry.state)}>{t(`states.${entry.state}`)}</StatusChip>
      </div>
      <p className={`t-body ${styles.lede}`}>
        {entry.requester === null
          ? t('askedUnknown', { date: day(entry.requestedAt) })
          : t('asked', { person: entry.requester.displayName, date: day(entry.requestedAt) })}
      </p>
      {entry.state === RELATIONSHIP_STATE.ACTIVE ? (
        <dl className={styles.grantFacts}>
          <dt>{t('report')}</dt>
          <dd>
            {entry.requests.length === 0 ? (
              t('reportNone')
            ) : (
              <ul className={styles.requests}>
                {entry.requests.map((request) => (
                  <MonitorRequestItem key={request.id} request={request} monitorName={entry.monitorName} />
                ))}
              </ul>
            )}
          </dd>
          <dt>{t('lastDay')}</dt>
          <dd>{entry.expiresOn === null ? t('noEnd') : format.dateTime(calendarDay(entry.expiresOn), 'calendar')}</dd>
          <dt>{t('openers')}</dt>
          <dd>
            {entry.openers.length === 0
              ? t('openersNone')
              : format.list(
                  entry.openers.map((person) => person.displayName),
                  'enumeration',
                )}
          </dd>
        </dl>
      ) : null}
      {entry.state === RELATIONSHIP_STATE.DECLINED ? (
        <>
          <p className={`t-body ${styles.lede}`}>{t('declinedOn', { date: day(entry.stateChangedAt) })}</p>
          {entry.declineReason === null ? null : (
            <dl className={styles.grantFacts}>
              <dt>{t('reason')}</dt>
              <dd>{entry.declineReason}</dd>
            </dl>
          )}
        </>
      ) : null}
      <MonitorEntryActions id={entry.id} state={entry.state} monitorName={entry.monitorName} />
    </article>
  );
}
