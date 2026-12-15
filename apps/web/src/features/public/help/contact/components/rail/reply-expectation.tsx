import type { SupportChannel } from '@easyesg/contracts';
import { getFormatter, getNow, getTranslations } from 'next-intl/server';
import pageStyles from '../../../shared/help-page.module.css';
import { replyDayOf, weekdayKeyOf } from '../../../shared/support-promise';
import { supportWordsOf } from '../../../shared/support-words';
import { medianPartsOf } from '../../tools/median-reply';
import { CONTACT_MESSAGES } from '../shared/contact-messages';
import styles from '../shared/contact.module.css';

/**
 * *When you will hear back* (task 228; artboard 04; `architecture.md` §12.5.6's task-227 row (5)) — the right-hand
 * column's lead: what support promises and the reply a request sent now can expect, which the api computes in Chișinău
 * time from the channel's hours, days and holidays and serves rounded up to the hour, then the office hours beneath.
 * **Since task 239 the median leads it** — the working time from sending to support's first answer over the last 30
 * days, which the api serves beside the channel and withholds below five answered requests, so nothing is drawn until
 * it does (§12.5.6's task-239 row (3), (6)). The artboard's plan line is task 240's. **Drawn only where the channel was
 * read**: a promise is not guessed.
 *
 * *Today*, *tomorrow* and the weekday are counted in Chișinău's calendar against the request's own clock (`getNow`),
 * on the server — the clock rule's case, since the card is server-rendered.
 */
export async function ReplyExpectation({ channel }: { readonly channel: SupportChannel }) {
  const [t, format, now, words] = await Promise.all([
    getTranslations(CONTACT_MESSAGES),
    getFormatter(),
    getNow(),
    supportWordsOf(channel),
  ]);
  const by = new Date(channel.replyExpectedBy);
  const when = t('reply.when', {
    day: replyDayOf({ by, now }),
    isoDay: weekdayKeyOf(by),
    time: format.dateTime(by, 'supportClock'),
    weekday: format.dateTime(by, 'supportWeekday'),
    date: format.dateTime(by, 'supportDay'),
  });

  const median = channel.medianReplyWorkingMinutes === null ? null : medianPartsOf(channel.medianReplyWorkingMinutes);

  return (
    <section aria-labelledby="contact-reply" className={`${pageStyles.card} ${pageStyles.lead}`}>
      <div className={pageStyles.cardOnly}>
        <h2 id="contact-reply" className={pageStyles.eyebrow}>
          {t('reply.title')}
        </h2>
        {median === null ? null : (
          <p className={styles.median}>
            <span className={styles.medianValue}>{t('reply.median.value', median)}</span>
            <span className={`t-caption ${pageStyles.muted}`}>{t('reply.median.label')}</span>
          </p>
        )}
        <p className={`t-caption ${pageStyles.body}`}>{t('reply.body', { within: words.within, when })}</p>
        <dl className={`${pageStyles.fact} ${pageStyles.ruled}`}>
          <dt className={`t-caption ${pageStyles.muted}`}>{words.hoursLabel}</dt>
          <dd className={pageStyles.factValue}>{words.hours}</dd>
        </dl>
      </div>
    </section>
  );
}
