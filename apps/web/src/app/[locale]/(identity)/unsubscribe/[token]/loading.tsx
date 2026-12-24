import { getTranslations } from 'next-intl/server';
import { Spinner } from '@easyesg/ui';
import { UNSUBSCRIBE_MESSAGES } from '@/features/identity/unsubscribe/components/shared/unsubscribe-messages';
import styles from '@/features/identity/shared/styles/identity-screens.module.css';
import { FocusCard } from '@/shared/focus-card';
import { FocusHeading } from '@/shared/focus-heading';

/**
 * S-38's **loading — initial** (§8.1, UX-90): the whole body waits on the link's read, as S-03's does, so the heading
 * renders and the card names the wait. S-03's loading state records why it cannot pin the locale; the same holds here.
 */
export default async function UnsubscribeLoading() {
  const t = await getTranslations(UNSUBSCRIBE_MESSAGES);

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
