import { PageHeading } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { PROFILE_MESSAGES } from '../shared/profile-messages';

/**
 * S-15's heading where no form is drawn to carry it: the record's own title and summary, over its failed arms (UX-99).
 * The summary stood beneath the message until 15 Dec 2026, with no title above either.
 */
export async function ProfileHeading() {
  const t = await getTranslations(PROFILE_MESSAGES);
  return <PageHeading title={t('title')} summary={t('lede')} />;
}
