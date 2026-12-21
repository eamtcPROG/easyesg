import { RELATIONSHIP_STATE, type ClientAccessEntry } from '@easyesg/contracts';
import { StatusChip } from '@easyesg/ui';
import { getFormatter, getTranslations } from 'next-intl/server';
import { calendarDay } from '@/lib/legal-date';
import { relationshipMeaningOf } from '../../../tools/advisor-access';
import { ADVISOR_ACCESS_MESSAGES } from '../shared/advisor-access-messages';
import styles from '../../styles/access.module.css';
import { AdvisorEntryActions } from './advisor-entry-actions';

/**
 * One firm on S-16's *Advisor access* (task 119.2; FR-198): who at the firm asked and when, its state, and what that
 * state means here — **a grant names what it opens, its last day and the firm's people able to enter today** (the
 * firm's administrators and the staff its own scope sends to this organization, read inside the firm's query), a
 * decline its day and the reason the organization kept, which the firm never sees (OQ-26 (4)).
 */
export async function AdvisorAccessEntry({ entry }: { readonly entry: ClientAccessEntry }) {
  const [t, format] = await Promise.all([getTranslations(ADVISOR_ACCESS_MESSAGES), getFormatter()]);
  const day = (instant: number) => format.dateTime(instant, 'long');
  const names = (words: readonly string[]) => format.list(words, 'enumeration');

  return (
    <article className={styles.grantBody}>
      <div className={styles.grantHead}>
        <p className={`t-body ${styles.grantTitle}`}>{entry.firmName}</p>
        <StatusChip meaning={relationshipMeaningOf(entry.state)}>{t(`states.${entry.state}`)}</StatusChip>
      </div>
      <p className={`t-body ${styles.lede}`}>
        {entry.requester === null
          ? t('askedUnknown', { date: day(entry.requestedAt) })
          : t('asked', { person: entry.requester.displayName, date: day(entry.requestedAt) })}
      </p>
      {entry.state === RELATIONSHIP_STATE.ACTIVE ? (
        <dl className={styles.grantFacts}>
          <dt>{t('opens')}</dt>
          <dd>{entry.entities.length === 0 ? t('opensNone') : names(entry.entities.map((entity) => entity.name))}</dd>
          <dt>{t('lastDay')}</dt>
          <dd>{entry.expiresOn === null ? t('noEnd') : format.dateTime(calendarDay(entry.expiresOn), 'calendar')}</dd>
          <dt>{t('enterers')}</dt>
          <dd>{entry.enterers.length === 0 ? t('enterersNone') : names(entry.enterers.map((person) => person.displayName))}</dd>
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
      <AdvisorEntryActions id={entry.id} state={entry.state} firmName={entry.firmName} />
    </article>
  );
}
