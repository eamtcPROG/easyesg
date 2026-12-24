import { Button } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { MARKETING_MESSAGES } from './marketing-messages';
import styles from './marketing-start.module.css';

/**
 * *Start your report* — the page's one act, S-29's way on to registration, as a link through this app's `Link`.
 *
 * In `shared/` because the hero opens with it and the closing ends with it, in one size and one wording.
 */
export async function MarketingStart() {
  const t = await getTranslations(MARKETING_MESSAGES);

  return (
    <Button asChild className={styles.start}>
      <Link href={ROUTES.REGISTER}>{t('start')}</Link>
    </Button>
  );
}
