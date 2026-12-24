import { getTranslations } from 'next-intl/server';
import { Spinner } from '@easyesg/ui';
import styles from '@/features/identity/shared/styles/identity-screens.module.css';
import { ACCEPTANCE_MESSAGES } from '@/features/identity/acceptance/components/shared/acceptance-messages';
import { FocusCard } from '@/shared/focus-card';
import { FocusHeading } from '@/shared/focus-heading';

/**
 * S-43's **loading — initial** (§8.1, UX-90), S-36's shape: the whole body waits on one read — what the account owes —
 * so there is no shell worth streaming ahead of it, and a `loading.tsx` is what stops the browser sitting on the
 * previous page for the round trip. It cannot pin the locale, for S-36's loading state's reason.
 */
export default async function AcceptTermsLoading() {
  const t = await getTranslations(ACCEPTANCE_MESSAGES);

  return (
    <>
      <FocusHeading title={t('title')} />
      <FocusCard>
        <p className={styles.bodyText} role="status">
          <Spinner /> {t('loading')}
        </p>
      </FocusCard>
    </>
  );
}
