import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import { ScreenPage } from '~/shared/screen-page';

/** A-17's title and what it lists, over its states and its board alike (tasks 67.10, 294). */
export function NotificationCategoriesPage({ children }: { readonly children: ReactNode }) {
  const t = useTranslations('platform.notificationCategories');
  return (
    <ScreenPage title={t('title')} description={t('lede')}>
      {children}
    </ScreenPage>
  );
}
