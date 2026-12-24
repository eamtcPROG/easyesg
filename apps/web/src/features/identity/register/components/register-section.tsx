import { SOCIAL_SIGN_IN_INTENT } from '@easyesg/contracts';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { SocialNoticeCallout } from '../../social/components/social-notice';
import { SocialProviders } from '../../social/components/social-providers';
import styles from '../../shared/styles/identity-screens.module.css';
import { RegisterForm } from './register-form';
import { FocusHeading } from '@/shared/focus-heading';

/**
 * S-01's registration region: the address's three query parameters read, and the heading, the
 * provider callback's notice and the credential form — with the provider choices inside its card — drawn from them
 * (`section-reads-parts-render`; the page is a shell since task 157).
 *
 * `?notice=` is the provider callback's outcome report, which `SocialNoticeCallout` validates against
 * its closed vocabulary before anything renders. `?invitation=` and `?return=` are S-03's hand-off,
 * carried to the form — whose action sends the invitation to the API — and `?return=` to the provider
 * flow too, each path sanitising it where it is finally used.
 */
export async function RegisterSection({
  searchParams,
}: {
  readonly searchParams: Promise<{ notice?: string; invitation?: string; return?: string }>;
}) {
  const [t, { notice, invitation, return: returnTo }] = await Promise.all([
    getTranslations('identity.register'),
    searchParams,
  ]);

  return (
    <>
      <FocusHeading title={t('title')} lede={t('subtitle')} />
      <div className={styles.notice}>
        <SocialNoticeCallout notice={notice} />
      </div>
      {/* The providers go inside the form's card, below the rule, as sign-in's do (task 287) — handed in as a slot,
          because a Client Component cannot import the Server Component that reads them. Still streamed
          (async-suspense-boundaries): the list is an API round trip, and the credential form must not wait on it — with
          the api unreachable the component renders null and password registration stands alone. */}
      <RegisterForm
        invitationToken={invitation}
        returnTo={returnTo}
        providers={
          <Suspense fallback={null}>
            <SocialProviders intent={SOCIAL_SIGN_IN_INTENT.REGISTER} returnTo={returnTo} />
          </Suspense>
        }
      />
    </>
  );
}
