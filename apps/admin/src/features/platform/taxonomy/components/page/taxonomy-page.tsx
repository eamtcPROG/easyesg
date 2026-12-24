import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import { ScreenPage } from '~/shared/screen-page';
import { ScreenTabs } from '~/shared/screen-tabs';
import { TAXONOMY_VIEW, taxonomyViewOf, withTaxonomyView, type TaxonomySearch } from '../../tools/taxonomy-search';

/** In the order the row draws them: what is registered, what a pair changes, what moves. */
const VIEWS = [TAXONOMY_VIEW.VERSIONS, TAXONOMY_VIEW.MAPPING, TAXONOMY_VIEW.RUNS] as const;

/**
 * A-04's title over whichever of its three views is open, and whatever state its read is in (task 294; `design_spec.md`
 * §4.7). **Each tab carries the open pair where its view has one**, so the pair whose mapping was just published is the
 * pair a run starts over.
 */
export function TaxonomyPage({
  search,
  children,
}: {
  readonly search: TaxonomySearch;
  readonly children: ReactNode;
}) {
  const t = useTranslations('platform.taxonomy');
  return (
    <ScreenPage
      title={t('title')}
      description={t('lede')}
      tabs={
        <ScreenTabs
          to="/taxonomy"
          current={taxonomyViewOf(search)}
          tabs={VIEWS.map((key) => ({ key, name: t(`views.${key}`), search: withTaxonomyView(search, key) }))}
        />
      }
    >
      {children}
    </ScreenPage>
  );
}
