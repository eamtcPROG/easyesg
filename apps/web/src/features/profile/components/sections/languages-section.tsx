'use client';

import type { AccountProfile } from '@easyesg/contracts';
import type { Locale } from '@easyesg/i18n';
import { RecordSection } from '@easyesg/ui';
import { FormSelect } from '@easyesg/ui/forms';
import { useTranslations } from 'next-intl';
import type { Control } from 'react-hook-form';
import { useOfferedLocales } from '@/shared/offered-locales';
import { languageChoices } from '../../tools/language-choices';
import type { ProfileFields } from '../../tools/profile-fields';
import { PROFILE_MESSAGES } from '../shared/profile-messages';
import styles from '../styles/profile.module.css';

/**
 * Three languages, chosen independently (task 52.3; FR-10, FR-52, FR-169; §12.5.6's task-52.3 row (3)) — the artboard's
 * three and `architecture.md` §9's *selected independently*: what the person reads the application in, the language an
 * export starts from, and the language every message to them is written in. Reading the interface in English does not
 * oblige anyone to file in English.
 *
 * **Each lists the platform's offer since task 252** (§12.5.6's task-252 row (4)), and the language it has stored where
 * that is no longer offered — `languageChoices` — so the three can differ for as long as one holds a withdrawn locale.
 */
export function LanguagesSection({
  control,
  profile,
}: {
  readonly control: Control<ProfileFields>;
  readonly profile: Pick<AccountProfile, 'locale' | 'exportLocale' | 'emailLocale'>;
}) {
  const t = useTranslations(PROFILE_MESSAGES);
  const tLocales = useTranslations('chrome.locales');
  const offered = useOfferedLocales();
  const optionsFor = (stored: Locale) =>
    languageChoices({ offered, stored }).map((code) => ({ value: code, label: tLocales(code) }));

  return (
    <RecordSection id="languages" heading={t('languages.heading')} description={t('languages.lede')}>
      <div className={styles.languages}>
        <FormSelect
          control={control}
          name="locale"
          label={t('languages.interface')}
          help={t('languages.interfaceHelp')}
          options={optionsFor(profile.locale)}
        />
        <FormSelect
          control={control}
          name="exportLocale"
          label={t('languages.export')}
          help={t('languages.exportHelp')}
          options={optionsFor(profile.exportLocale)}
        />
        <FormSelect
          control={control}
          name="emailLocale"
          label={t('languages.email')}
          help={t('languages.emailHelp')}
          options={optionsFor(profile.emailLocale)}
        />
      </div>
    </RecordSection>
  );
}
