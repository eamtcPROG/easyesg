import { RecordAside, RecordAsideSection } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { ROUTES } from '@/lib/routes';
import { OnwardLink } from '@/shared/onward-link';
import { CENTRE_MESSAGES } from '../shared/centre-messages';

/**
 * The card beside S-26's list (task 289): where a reader chooses what reaches them — S-26's route to S-27's
 * preferences (`design_spec.md` S-26's exits) — and that a mark made here is theirs alone (UX-64), which nothing on a
 * list of one organization's notices would otherwise say.
 */
export async function CentreAside() {
  const t = await getTranslations(`${CENTRE_MESSAGES}.aside`);
  return (
    <RecordAside>
      <RecordAsideSection id="choose-what-reaches-you" heading={t('choose.heading')}>
        <p>{t('choose.body')}</p>
        <p>
          <OnwardLink href={ROUTES.ACCOUNT_PREFERENCES}>{t('choose.link')}</OnwardLink>
        </p>
      </RecordAsideSection>
      <RecordAsideSection id="only-for-you" heading={t('yours.heading')}>
        <p>{t('yours.body')}</p>
      </RecordAsideSection>
    </RecordAside>
  );
}
