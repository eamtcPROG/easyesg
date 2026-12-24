import { useQuery } from '@tanstack/react-query';
import type { Locale } from '@easyesg/i18n';
import { useTranslations } from 'use-intl';
import { ScreenCard } from '~/shared/screen-card';
import { ScreenCardBody } from '~/shared/screen-card-body';
import { ScreenCardTable } from '~/shared/screen-card-table';
import { labelDiffQuery } from '../../../queries/taxonomy-console';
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
    <ScreenCard id="taxonomy-labels" title={t('title')} description={t('lede', pair)}>
      <ScreenCardBody>
        <LabelDiffLocale locale={locale} onLocaleChange={onLocaleChange} />
      </ScreenCardBody>
      <TaxonomyReadArms
        Frame={ScreenCardBody}
        query={query}
        ready={(diff) =>
          diff.official && diff.entries.length > 0 ? (
            <ScreenCardTable>
              <LabelDiffList entries={diff.entries} />
            </ScreenCardTable>
          ) : (
            <ScreenCardBody>{diff.official ? <LabelDiffUnchanged /> : <LabelDiffUnofficial />}</ScreenCardBody>
          )
        }
      />
    </ScreenCard>
  );
}
