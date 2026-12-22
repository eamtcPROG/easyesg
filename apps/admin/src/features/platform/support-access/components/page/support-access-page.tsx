import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import { ScreenPage } from '~/shared/screen-page';
import { ScreenTabs } from '~/shared/screen-tabs';
import { SUPPORT_ACCESS_VIEW, withSupportAccessView, type SupportAccessView } from '../../tools/support-access-search';

/**
 * A-07's title over whichever of its two views is open (tasks 67.9, 294; `design_spec.md` §4.7): what the screen is
 * for, in the sentence that makes it evident the access is observed and the organization's to give (UX-124; FR-78 as
 * amended).
 */
export function SupportAccessPage({ view, children }: { readonly view: SupportAccessView; readonly children: ReactNode }) {
  const t = useTranslations('platform.supportAccess');
  return (
    <ScreenPage
      title={t('title')}
      description={t('lede')}
      tabs={
        <ScreenTabs
          to="/support-access"
          current={view}
          tabs={Object.values(SUPPORT_ACCESS_VIEW).map((key) => ({
            key,
            name: t(`views.${key}`),
            search: withSupportAccessView(key),
          }))}
        />
      }
    >
      {children}
    </ScreenPage>
  );
}
