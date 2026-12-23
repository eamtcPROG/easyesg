import type { AccountSupportRequests } from '@easyesg/contracts';
import { StatusChip } from '@easyesg/ui';
import { getFormatter, getNow, getTranslations } from 'next-intl/server';
import { NAMED_DAY } from '@/lib/legal-date';
import pageStyles from '../../../shared/help-page.module.css';
import { EARLIER_REQUEST_MEANING, changedDayOf } from '../../tools/earlier-requests';
import { CONTACT_MESSAGES } from '../shared/contact-messages';
import styles from '../shared/contact.module.css';

/** The anchor the bar's *Your earlier requests (n)* leads to. */
export const EARLIER_REQUESTS_ID = 'contact-earlier';

/**
 * *Your earlier requests* (task 239; artboard 04; `architecture.md` §12.5.6's task-239 row (4), (6)) — the right-hand
 * column's second card for a signed-in reader who has sent any: each request's first line, where support has put it, and
 * when, newest first. **Read on the server and drawn here only**: a reader's requests travel with their account, whatever
 * organization is bound, and a visitor has none to show. *Today* and *yesterday* are Chișinău's, against the request's
 * own clock — the clock rule's case, since the card is server-rendered.
 */
export async function EarlierRequests({ requests }: { readonly requests: AccountSupportRequests }) {
  const [t, format, now] = await Promise.all([getTranslations(CONTACT_MESSAGES), getFormatter(), getNow()]);

  return (
    <section aria-labelledby={EARLIER_REQUESTS_ID} className={pageStyles.card}>
      <div className={pageStyles.cardHead}>
        <h2 id={EARLIER_REQUESTS_ID} className={pageStyles.eyebrow}>
          {t('earlier.title')}
        </h2>
        {requests.total > requests.requests.length ? (
          <p className={`t-caption ${pageStyles.muted}`}>
            {t('earlier.caption', { shown: requests.requests.length, total: requests.total })}
          </p>
        ) : null}
      </div>
      <ul className={pageStyles.rows}>
        {requests.requests.map((request) => {
          const changedAt = new Date(request.changedAt);
          const day = changedDayOf({ changedAt, now });
          return (
            <li key={request.reference} className={styles.earlierRow}>
              <span className={pageStyles.rowTitle}>{request.title}</span>
              <span className={styles.earlierStanding}>
                <StatusChip meaning={EARLIER_REQUEST_MEANING[request.status]}>
                  {t(`earlier.statuses.${request.status}`)}
                </StatusChip>
                <span className={`t-caption ${pageStyles.muted}`}>
                  {t('earlier.changed', {
                    day,
                    time: format.dateTime(changedAt, 'supportClock'),
                    date: day === NAMED_DAY.EARLIER ? format.dateTime(changedAt, 'supportDay') : '',
                  })}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
