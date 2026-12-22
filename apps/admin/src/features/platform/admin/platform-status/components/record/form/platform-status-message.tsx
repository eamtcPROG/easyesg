import { TEXT_AREA_LABEL } from '@easyesg/ui';
import { FormTextArea } from '@easyesg/ui/forms';
import { LOCALES, SOURCE_LOCALE } from '@easyesg/i18n';
import { useId } from 'react';
import type { Control } from 'react-hook-form';
import { useTranslations } from 'use-intl';
import { characterCount, type PlatformStatusFields } from '../../../tools/platform-status-fields';
import { PLATFORM_STATUS_MESSAGES } from '../shared/platform-status-messages';

/** The api's bound on one language's message, in characters (`architecture.md` §12.5.6's task-233 row (3)). */
const MESSAGE_MAX = 500;

/**
 * A-24's message, a row per language (tasks 233, 294): **one question answered up to three times**, so the group says what
 * is asked and that it may be left out, and each row says only its language and what leaving it empty means.
 */
export function PlatformStatusMessage({ control }: { readonly control: Control<PlatformStatusFields> }) {
  const t = useTranslations(`${PLATFORM_STATUS_MESSAGES}.form`);
  const tLocales = useTranslations('platform.names.locales');
  const labelId = useId();

  return (
    <div role="group" aria-labelledby={labelId} className="flex flex-col gap-[var(--space-5)]">
      <p id={labelId} className="t-label">
        {t.rich('messagesLabel', {
          optional: (words) => <span className="font-normal text-[var(--text-muted)]">{words}</span>,
        })}
      </p>
      {LOCALES.map((locale) => (
        <FormTextArea
          key={locale}
          control={control}
          name={locale}
          label={tLocales(locale)}
          labelAt={TEXT_AREA_LABEL.BESIDE}
          help={t('messageRule', { locale })}
          rows={2}
          rules={{
            validate: (value, fields) => {
              if (characterCount(value) > MESSAGE_MAX) return t('messageTooLong');
              const translated = LOCALES.some((other) => other !== SOURCE_LOCALE && fields[other].trim() !== '');
              if (locale === SOURCE_LOCALE && value.trim() === '' && translated) return t('messageRomanianMissing');
              return true;
            },
          }}
        />
      ))}
    </div>
  );
}
