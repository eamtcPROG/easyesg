'use client';

import { RecordAside, RecordAsideSection } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { ROUTES } from '@/lib/routes';
import { OnwardLink } from '@/shared/onward-link';
import { PROFILE_MESSAGES } from '../shared/profile-messages';

/**
 * S-27's side column (`design_spec.md` S-27; task 289) — whose settings these are, which a reader of several
 * organizations has reason to doubt, and where signing in is managed, which is the other half of the account.
 */
export function ProfileAside() {
  const t = useTranslations(`${PROFILE_MESSAGES}.aside`);

  return (
    <RecordAside>
      <RecordAsideSection id="profile-yours" heading={t('yours.heading')}>
        <p>{t('yours.body')}</p>
      </RecordAsideSection>
      <RecordAsideSection id="profile-security" heading={t('security.heading')}>
        <p>{t('security.body')}</p>
        <OnwardLink href={ROUTES.ACCOUNT_CREDENTIALS}>{t('security.link')}</OnwardLink>
      </RecordAsideSection>
    </RecordAside>
  );
}
