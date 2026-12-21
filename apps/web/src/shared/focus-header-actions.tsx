'use client';

import { useTranslations } from 'next-intl';
import { Suspense } from 'react';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { LocaleChoice } from './locale-choice';
import { LocaleChoiceMenu } from './locale-choice-menu';

/**
 * The Focus header's actions: help, then the language (UX-109).
 *
 * **The language choice waits behind a boundary**, `PublicHeader`'s reason: it reads the address's query, which a
 * prerendered page does not have, and *not found* is drawn beneath those too. The fallback is the same control without
 * the query, so nothing moves when it arrives.
 *
 * In `shared/` since task 287, when *not found* took the header the identity screens had alone.
 */
export function FocusHeaderActions() {
  const t = useTranslations('chrome');

  return (
    <>
      <Link href={ROUTES.HELP_CENTRE}>{t('helpCentre')}</Link>
      <Suspense fallback={<LocaleChoiceMenu query="" />}>
        <LocaleChoice />
      </Suspense>
    </>
  );
}
