import { BrandMark, FocusShell, type FocusMeasure } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { FocusHeaderActions } from './focus-header-actions';
import { SiteFooter } from './site-footer';

/**
 * The Focus archetype with this app's chrome in it: the brand, help and the language above, the legal footer beneath.
 *
 * **It reads nothing about the request**, because *not found* draws it and that is rendered beneath every page of
 * `[locale]`, the prerendered home included (`address-notice.tsx`). Which languages it lists is the caller's to provide
 * through `OfferedLocalesScope`; without one it lists those the release was built with.
 *
 * In `shared/` because the identity layout and *not found* both draw it (task 287): a reader who is lost is offered the
 * way to help and to their own language that a reader signing in is.
 */
export async function FocusFrame({
  measure,
  children,
}: {
  readonly measure?: FocusMeasure;
  readonly children: ReactNode;
}) {
  const t = await getTranslations('chrome');

  return (
    <FocusShell
      measure={measure}
      brand={
        // **Not prefetched** (task 74.4), for `public-header.tsx`'s reason: the landing is static since that task, and the
        // router prefetches a static page in segments it partly leaves unread, holding requests open for the life of the
        // page — found as `networkidle` never arriving on S-36.
        <Link href={ROUTES.LANDING} prefetch={false} aria-label={t('brandHome')}>
          <BrandMark />
        </Link>
      }
      actions={<FocusHeaderActions />}
      footer={<SiteFooter />}
    >
      {children}
    </FocusShell>
  );
}
