import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import { ScreenPage } from '~/shared/screen-page';

/** A-18's title and what it configures, over its states and its board alike (tasks 67.11, 294). */
export function IdentityProvidersPage({ children }: { readonly children: ReactNode }) {
  const t = useTranslations('platform.identityProviders');
  return (
    <ScreenPage title={t('title')} description={t('lede')}>
      {children}
    </ScreenPage>
  );
}
