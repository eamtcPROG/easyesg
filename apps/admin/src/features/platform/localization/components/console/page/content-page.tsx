import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import { ScreenPage } from '~/shared/screen-page';
import { ScreenTabs } from '~/shared/screen-tabs';
import { contentViewOf, contentViewsFor, withContentView, type ContentConsoleSearch } from '../../../tools/content-console-search';

/**
 * A-03's title over whichever of its views is open, and whatever state its read is in (task 294; `design_spec.md`
 * §4.7). What starts new work is the items' alone, and arrives with them.
 */
export function ContentPage({
  search,
  canPublish,
  starts,
  children,
}: {
  readonly search: ContentConsoleSearch;
  /** Whether the operator's roles may publish — the locales are offered to nobody else. */
  readonly canPublish: boolean;
  readonly starts?: ReactNode;
  readonly children: ReactNode;
}) {
  const t = useTranslations('platform.content');
  return (
    <ScreenPage
      title={t('title')}
      description={t('lede')}
      starts={starts}
      tabs={
        <ScreenTabs
          to="/content"
          current={contentViewOf({ search, canPublish })}
          tabs={contentViewsFor({ canPublish }).map((key) => ({ key, name: t(`views.${key}`), search: withContentView(key) }))}
        />
      }
    >
      {children}
    </ScreenPage>
  );
}
