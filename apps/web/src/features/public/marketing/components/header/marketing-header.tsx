import { BUTTON_VARIANT, BrandMark, Button, SWITCHER_TONE } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { HelpCentreLink } from '@/shared/help-centre-link';
import { LocaleChoice } from '@/shared/locale-choice';
import { LocaleChoiceMenu } from '@/shared/locale-choice-menu';
import { PublicDrawer } from '@/shared/public-drawer';
import { PublicDrawerMenu } from '@/shared/public-drawer-menu';
import { MARKETING_BAND } from '../shared/marketing-bands';
import { MARKETING_MESSAGES } from '../shared/marketing-messages';
import styles from './marketing-header.module.css';

/**
 * The marketing home's band (task 305): the page's own ground at the top, a white bar with a rule once the reader
 * scrolls, and in view the whole way down.
 *
 * **What `public-header.tsx` carries, in the same order** — help before the language, sign-in and registration (UX-109,
 * WCAG 2.2 3.2.6) — with two of the page's own sections before it. Below the wide frame the sections and *Start your
 * report* go, the hero carrying the second; on a phone the language, help and registration move into the same drawer,
 * and sign-in stays on the band.
 *
 * **The two that read the query string sit under `<Suspense>`** with the menu for no query as fallback, for
 * `public-header.tsx`'s reason: this page is prerendered.
 */
export async function MarketingHeader() {
  const [t, page] = await Promise.all([getTranslations('chrome'), getTranslations(MARKETING_MESSAGES)]);

  return (
    <header className={styles.bar} aria-label={t('publicHeader.label')}>
      <Link className={styles.brand} href={ROUTES.LANDING} prefetch={false} aria-label={t('brandHome')}>
        <BrandMark />
      </Link>
      <nav className={styles.sections} aria-label={page('header.sections')}>
        <a className={styles.link} href={`#${MARKETING_BAND.STEPS}`}>
          {page('header.howItWorks')}
        </a>
        <a className={styles.link} href={`#${MARKETING_BAND.TOPICS}`}>
          {page('header.topics')}
        </a>
      </nav>
      <HelpCentreLink className={`${styles.link} ${styles.help}`}>{t('helpCentre')}</HelpCentreLink>
      <div className={styles.actions}>
        <div className={styles.language}>
          <Suspense fallback={<LocaleChoiceMenu query="" tone={SWITCHER_TONE.CODE} />}>
            <LocaleChoice tone={SWITCHER_TONE.CODE} />
          </Suspense>
        </div>
        <Link className={styles.link} href={ROUTES.SIGN_IN}>
          {t('publicHeader.signIn')}
        </Link>
        <Button asChild variant={BUTTON_VARIANT.SECONDARY} className={styles.register}>
          <Link href={ROUTES.REGISTER}>{page('start')}</Link>
        </Button>
        <Suspense fallback={<PublicDrawerMenu query="" />}>
          <PublicDrawer />
        </Suspense>
      </div>
    </header>
  );
}
