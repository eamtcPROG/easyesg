import { useQuery } from '@tanstack/react-query';
import type { Locale } from '@easyesg/i18n';
import { useTranslations } from 'use-intl';
import { labelDiffQuery } from '../../../queries/taxonomy-console';
import { TaxonomyRegion } from '../../shared/taxonomy-region';
import { TaxonomyReadArms } from '../../states/taxonomy-read-arms';
import { LabelDiffList } from '../list/label-diff-list';
import { LabelDiffLocale } from '../locale/label-diff-locale';
import { LABEL_DIFF_MESSAGES } from '../shared/label-diff-messages';
import { LabelDiffUnchanged } from '../states/label-diff-unchanged';
import { LabelDiffUnofficial } from '../states/label-diff-unofficial';

/**
 * EFRAG's labels that changed between the open pair, in a locale (task 67.6; moved here from A-03, §12.5.6's task-67.5
 * row (6)) — official only where EFRAG publishes the locale for both versions, and said so where it does not. **The
 * section reads the diff and picks the arm**; the locale choice, the list and the two states draw what they are handed.
 */
export function LabelDiffRegion({
  pair,
  locale,
  onLocaleChange,
}: {
  readonly pair: { readonly from: string; readonly to: string };
  readonly locale: Locale;
  readonly onLocaleChange: (locale: Locale) => void;
}) {
  const t = useTranslations(LABEL_DIFF_MESSAGES);
  const query = useQuery(labelDiffQuery({ ...pair, locale }));

  return (
    <TaxonomyRegion id="taxonomy-labels" title={t('title')} lede={t('lede', pair)}>
      <LabelDiffLocale locale={locale} onLocaleChange={onLocaleChange} />
      <TaxonomyReadArms
        query={query}
        ready={(diff) =>
          !diff.official ? (
            <LabelDiffUnofficial />
          ) : diff.entries.length === 0 ? (
            <LabelDiffUnchanged />
          ) : (
            <LabelDiffList entries={diff.entries} />
          )
        }
      />
    </TaxonomyRegion>
  );
}
