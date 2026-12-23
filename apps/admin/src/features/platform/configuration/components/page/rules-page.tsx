import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import { ScreenPage } from '~/shared/screen-page';
import { ScreenTabs } from '~/shared/screen-tabs';
import { FAMILY_OF_VIEW, RULES_VIEW, rulesViewOf, withRulesView, type RulesSearch } from '../../tools/address/rules-search';

/** A-05's title over whichever of its three views is open, and whatever state its read is in (task 294; §4.7). */
export function RulesPage({ search, children }: { readonly search: RulesSearch; readonly children: ReactNode }) {
  const t = useTranslations('platform.rules');
  return (
    <ScreenPage
      title={t('title')}
      description={t('lede')}
      tabs={
        <ScreenTabs
          to="/rules"
          current={rulesViewOf(search)}
          tabs={Object.values(RULES_VIEW).map((key) => ({
            key,
            name: t(`families.${FAMILY_OF_VIEW[key]}.title`),
            search: withRulesView(key),
          }))}
        />
      }
    >
      {children}
    </ScreenPage>
  );
}
