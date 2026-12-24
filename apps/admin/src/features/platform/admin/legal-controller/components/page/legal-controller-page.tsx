import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import { ScreenPage } from '~/shared/screen-page';
import { LEGAL_CONTROLLER_MESSAGES } from '../record/shared/legal-controller-messages';

/** A-21's title and whom it describes, over its states and its record alike (tasks 75, 294). */
export function LegalControllerPage({ children }: { readonly children: ReactNode }) {
  const t = useTranslations(LEGAL_CONTROLLER_MESSAGES);
  return (
    <ScreenPage title={t('title')} description={t('lede')}>
      {children}
    </ScreenPage>
  );
}
