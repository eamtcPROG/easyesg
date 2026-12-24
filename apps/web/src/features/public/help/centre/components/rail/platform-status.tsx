import { maintenancePhaseOf, type PlatformStatus as PublishedStatus } from '@easyesg/contracts';
import type { Locale } from '@easyesg/i18n';
import { getFormatter, getNow, getTranslations } from 'next-intl/server';
import { dateRange } from '@/lib/date-range';
import pageStyles from '../../../shared/help-page.module.css';
import { publishedDayOf } from '../../tools/platform-status';
import { HELP_CENTRE_MESSAGES } from '../shared/help-centre-messages';
import styles from './rail.module.css';

/**
 * *Platform status* (task 233; artboard 01; `architecture.md` §12.5.6's task-233 row) — what an operator published on
 * A-24: the state as its headline, its colour beside the word and never alone (UX-102); when it was published, where
 * the artboard says *Checked*; planned maintenance until it ends, under way once started; and the operator's message.
 * **Drawn only where the status was read**: a status is not guessed. A message served in Romanian to a reader of
 * another language carries its language (WCAG 2.2 3.1.2).
 *
 * Today and the window are counted in Chișinău against the request's own clock (`getNow`), on the server.
 */
export async function PlatformStatus({ status, page }: { readonly status: PublishedStatus; readonly page: Locale }) {
  const [t, format, now] = await Promise.all([getTranslations(HELP_CENTRE_MESSAGES), getFormatter(), getNow()]);
  const publishedAt = new Date(status.publishedAt);
  const published = t('status.published', {
    day: publishedDayOf({ publishedAt, now }),
    time: format.dateTime(publishedAt, 'supportClock'),
    date: format.dateTime(publishedAt, 'supportDay'),
  });
  const window = status.maintenance;
  const maintenance =
    window === null
      ? null
      : t('status.maintenance', {
          phase: maintenancePhaseOf({ startsAt: new Date(window.startsAt), now }),
          end: format.dateTime(new Date(window.endsAt), 'supportClock'),
          window: dateRange({
            format,
            from: new Date(window.startsAt),
            to: new Date(window.endsAt),
            as: 'statusWindow',
          }),
        });

  return (
    <section aria-labelledby="help-status" className={pageStyles.card}>
      <div className={pageStyles.cardOnly}>
        <h2 id="help-status" className={pageStyles.eyebrow}>
          {t('status.title')}
        </h2>
        <p className={styles.state}>
          <span className={styles.stateDot} data-state={status.state} aria-hidden="true" />
          {t('status.state', { state: status.state })}
        </p>
        <p className={`t-caption ${pageStyles.muted}`}>
          {maintenance === null ? published : `${published} ${maintenance}`}
        </p>
        {status.message === null ? null : (
          <p
            className={`t-caption ${pageStyles.body}`}
            lang={status.messageLocale !== null && status.messageLocale !== page ? status.messageLocale : undefined}
          >
            {status.message}
          </p>
        )}
      </div>
    </section>
  );
}
