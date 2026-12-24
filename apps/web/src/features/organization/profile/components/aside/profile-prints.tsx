'use client';

import { RecordAsideSection } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { ENTITIES_MESSAGES } from '@/features/entities/components/shared/entity-messages';
import { ROUTES } from '@/lib/routes';
import { OnwardLink } from '@/shared/onward-link';
import { PROFILE_MESSAGES } from '../shared/profile-messages';

/**
 * *What prints on a report* — none of what this screen holds. The legal form, the address and the contact a report names
 * are each company's, on S-13 (tasks 175 and 177), and a reader looking for them here is told where they are and taken
 * there; the link is named as S-13 names itself.
 */
export function ProfilePrints() {
  const t = useTranslations(`${PROFILE_MESSAGES}.prints`);
  const tEntities = useTranslations(ENTITIES_MESSAGES);

  return (
    <RecordAsideSection id="profile-prints" heading={t('title')}>
      <p>{t('body')}</p>
      <OnwardLink href={ROUTES.ENTITIES}>{tEntities('title')}</OnwardLink>
    </RecordAsideSection>
  );
}
