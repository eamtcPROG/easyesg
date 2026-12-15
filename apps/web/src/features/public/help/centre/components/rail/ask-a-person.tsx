import type { SupportChannel } from '@easyesg/contracts';
import { Button } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { helpOriginQuery } from '@/lib/help-origin';
import { ROUTES } from '@/lib/routes';
import pageStyles from '../../../shared/help-page.module.css';
import { supportWordsOf } from '../../../shared/support-words';
import { HELP_CENTRE_MESSAGES } from '../shared/help-centre-messages';

/**
 * *Ask a person* (tasks 227, 228; artboard 01) — the right-hand column's lead for a signed-in reader: who answers and in
 * what languages, what support promises, *Write to support* (S-34), and support's office hours beneath it, read from the
 * support channel (`architecture.md` §12.5.6's task-227 row (5)). Where the channel cannot be read, the promise and the
 * hours are left out, never guessed. The artboard's plan is task 240's (row (5)), not drawn before its data exists; its
 * *Grant temporary access* is `let-support-see.tsx`'s since task 238.
 */
export async function AskAPerson({
  channel,
  origin,
}: {
  readonly channel: SupportChannel | null;
  /** Where the help was opened from, which *Write to support* carries on (task 236). */
  readonly origin: string | null;
}) {
  const [t, words] = await Promise.all([
    getTranslations(HELP_CENTRE_MESSAGES),
    channel === null ? null : supportWordsOf(channel),
  ]);

  return (
    <section aria-labelledby="help-ask" className={`${pageStyles.card} ${pageStyles.lead}`}>
      <div className={pageStyles.cardHead}>
        <h2 id="help-ask" className="t-heading-3">
          {t('ask.title')}
        </h2>
        <p className={`t-caption ${pageStyles.body}`}>
          {words === null ? t('ask.body') : t('ask.bodyPromise', { within: words.within })}
        </p>
      </div>
      <div className={pageStyles.cardBody}>
        <Button asChild>
          <Link href={{ pathname: ROUTES.HELP_CONTACT, query: helpOriginQuery(origin) }}>{t('ask.action')}</Link>
        </Button>
        {words === null ? null : (
          <dl className={pageStyles.fact}>
            <dt className={`t-caption ${pageStyles.muted}`}>{words.hoursLabel}</dt>
            <dd className={pageStyles.factValue}>{words.hours}</dd>
          </dl>
        )}
      </div>
    </section>
  );
}
