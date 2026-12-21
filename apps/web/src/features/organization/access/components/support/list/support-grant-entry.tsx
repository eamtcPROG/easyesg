import { SUPPORT_ACCESS_ORIGIN, SUPPORT_ACCESS_STATE, type OrganizationSupportAccessEntry } from '@easyesg/contracts';
import { StatusChip } from '@easyesg/ui';
import { getFormatter, getTranslations } from 'next-intl/server';
import { EndControl } from '@/features/support-access/components/active/controls/end-control';
import { supportAccessMeaningOf } from '../../../tools/support-access-history';
import { SUPPORT_GRANTS_MESSAGES } from '../shared/support-grants-messages';
import styles from '../../styles/access.module.css';
import { SupportGrantReads } from './support-grant-reads';

/**
 * One grant on S-16's *Support access* (task 238): who asked for it or gave it and under which reference, what it opens
 * — every report, for an operator's request, or the one report a grant given with a request names — its state and
 * times, and every read made under it. **A running one carries *End access***, the banner's own control: this region is
 * an Organization Administrator's, which is who may end it.
 */
export async function SupportGrantEntry({
  entry,
  now,
}: {
  readonly entry: OrganizationSupportAccessEntry;
  readonly now: Date;
}) {
  const [t, format] = await Promise.all([getTranslations(SUPPORT_GRANTS_MESSAGES), getFormatter()]);
  const person = entry.requesterEmail ?? t('unknownPerson');
  const withRequest = entry.origin === SUPPORT_ACCESS_ORIGIN.SUPPORT_REQUEST;
  const opens =
    entry.report === null
      ? t('scope.every')
      : entry.report.entityName === null || entry.report.fiscalYear === null
        ? t('scope.unnamed')
        : t('scope.one', { entity: entry.report.entityName, year: String(entry.report.fiscalYear) });
  const stamp = (instant: number) => format.dateTime(instant, 'stamp');

  return (
    <article className={styles.grantBody}>
      <div className={styles.grantHead}>
        <p className={`t-body ${styles.grantTitle}`}>
          {withRequest
            ? t('withRequest', { member: person, reference: entry.ticketReference })
            : t('operatorRequest', { operator: person, reference: entry.ticketReference })}
        </p>
        <StatusChip meaning={supportAccessMeaningOf(entry.state)}>{t(`states.${entry.state}`)}</StatusChip>
      </div>
      <dl className={styles.grantFacts}>
        <dt>{t('opens')}</dt>
        <dd>{opens}</dd>
        {entry.reason === null ? null : (
          <>
            <dt>{t('reason')}</dt>
            <dd>{entry.reason}</dd>
          </>
        )}
        <dt>{t('when')}</dt>
        <dd>
          {entry.grantedAt === null
            ? t('times.asked', { time: stamp(entry.requestedAt) })
            : t('times.granted', { time: stamp(entry.grantedAt) })}
          {entry.state === SUPPORT_ACCESS_STATE.ACTIVE && entry.expiresAt !== null
            ? ` ${t('times.runsUntil', { time: stamp(entry.expiresAt), left: format.relativeTime(entry.expiresAt, now) })}`
            : null}
          {entry.ended === null ? null : ` ${t('times.ended', { time: stamp(entry.ended.occurredAt) })}`}
          {entry.state === SUPPORT_ACCESS_STATE.EXPIRED && entry.expiresAt !== null
            ? ` ${t('times.expired', { time: stamp(entry.expiresAt) })}`
            : null}
        </dd>
      </dl>
      <SupportGrantReads accesses={entry.accesses} />
      {entry.state === SUPPORT_ACCESS_STATE.ACTIVE ? <EndControl requestId={entry.id} /> : null}
    </article>
  );
}
