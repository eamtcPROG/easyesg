import { LOCALES, type Locale } from '@easyesg/i18n';
import { Select } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { LABEL_DIFF_MESSAGES } from '../shared/label-diff-messages';

/**
 * The locale the label diff is read in (task 67.6), chosen from the locale registry. The choice is the address's (UX-4),
 * so the board is what holds it; this part only offers it.
 */
export function LabelDiffLocale({
  locale,
  onLocaleChange,
}: {
  readonly locale: Locale;
  readonly onLocaleChange: (locale: Locale) => void;
}) {
  const t = useTranslations(LABEL_DIFF_MESSAGES);
  const tLocales = useTranslations('platform.content.locales');

  return (
    <Select
      label={t('locale')}
      value={locale}
      options={LOCALES.map((candidate) => ({ value: candidate, label: tLocales(candidate) }))}
      onValueChange={(next) => {
        const chosen = LOCALES.find((candidate) => candidate === next);
        if (chosen !== undefined) onLocaleChange(chosen);
      }}
    />
  );
}
