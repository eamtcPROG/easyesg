import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { CONTACT_ACCESS_QUERY } from '@/lib/help-contact-access';
import { helpOriginQuery } from '@/lib/help-origin';
import { ROUTES } from '@/lib/routes';
import pageStyles from '../../../shared/help-page.module.css';
import { HELP_CENTRE_MESSAGES } from '../shared/help-centre-messages';

/**
 * *Let support see your screen* (task 238; artboard 01; `design_spec.md` S-32's controls) — an Organization
 * Administrator's offer to let support open a report, read-only, for 24 hours. **It grants nothing here**: *Grant
 * temporary access* opens S-34 with its switch on, where the report is named and the access given as the request is
 * sent — the one place a grant is tied to a request's reference (`architecture.md` §12.5.6's task-238 row (5)).
 */
export async function LetSupportSee({ origin }: { readonly origin: string | null }) {
  const t = await getTranslations(`${HELP_CENTRE_MESSAGES}.supportAccess`);

  return (
    <section aria-labelledby="help-support-access" className={pageStyles.card}>
      <div className={pageStyles.cardHead}>
        <h2 id="help-support-access" className="t-heading-3">
          {t('title')}
        </h2>
        <p className={`t-caption ${pageStyles.body}`}>{t('body')}</p>
      </div>
      <div className={pageStyles.cardBody}>
        <Button asChild variant={BUTTON_VARIANT.SECONDARY}>
          <Link href={{ pathname: ROUTES.HELP_CONTACT, query: { ...helpOriginQuery(origin), ...CONTACT_ACCESS_QUERY } }}>
            {t('action')}
          </Link>
        </Button>
      </div>
    </section>
  );
}
