import { getTranslations } from 'next-intl/server';
import { FOCUS_MEASURE, FocusColumn, Spinner } from '@easyesg/ui';
import { CREATE_ORGANIZATION_MESSAGES } from '@/features/organization/creation/components/create-organization-messages';
import { FocusHeading } from '@/shared/focus-heading';

/**
 * S-04's **loading — initial** (§8.1, UX-90; task 137), on S-16's precedent: the form waits on the countries the API
 * accepts. The heading and subtitle are the real ones, so nothing shifts when the form arrives. **No
 * `activateRequestLocale` here** — Next passes `loading.tsx` no props, correct only while `[locale]` declares
 * `force-dynamic`.
 */
export default async function CreateOrganizationLoading() {
  const t = await getTranslations(CREATE_ORGANIZATION_MESSAGES);

  return (
    <FocusColumn measure={FOCUS_MEASURE.WIDE}>
      <FocusHeading title={t('title')} lede={t('subtitle')} />
      <p className="t-body" role="status">
        <Spinner /> {t('loading')}
      </p>
    </FocusColumn>
  );
}
