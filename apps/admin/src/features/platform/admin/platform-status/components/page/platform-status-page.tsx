import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import { ScreenPage } from '~/shared/screen-page';
import { PLATFORM_STATUS_MESSAGES } from '../record/shared/platform-status-messages';

/** A-24's title and what a status is, over its states and its record alike (tasks 233, 294). */
export function PlatformStatusPage({ children }: { readonly children: ReactNode }) {
  const t = useTranslations(PLATFORM_STATUS_MESSAGES);
  return (
    <ScreenPage title={t('title')} description={t('lede')}>
      {children}
    </ScreenPage>
  );
}
