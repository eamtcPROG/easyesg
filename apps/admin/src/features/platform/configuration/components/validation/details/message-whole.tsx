import type { RuleMessage } from '@easyesg/contracts';
import { LOCALES } from '@easyesg/i18n';
import { FINDING_MESSAGE_PARTS } from '@easyesg/validation';
import { Check, X } from 'lucide-react';
import { useTranslations } from 'use-intl';
import { VERIFICATION_MESSAGES } from '../shared/verification-messages';

/**
 * A message as the organization reads it, in NFR-79's three parts, and the languages it is written in (task 295.4;
 * FR-73 item 3) — which stand beneath it because a message that lacks one is what a publication is refused for.
 */
export function MessageWhole({ message }: { readonly message: RuleMessage }) {
  const t = useTranslations(`${VERIFICATION_MESSAGES}.message`);
  return (
    <div className="flex flex-col gap-[var(--space-3)]">
      <dl className="flex flex-col gap-[var(--space-2)] rounded-[var(--radius-1)] border border-[var(--border-default)] bg-[var(--surface-default)] px-[var(--space-5)] py-[var(--space-4)] [font:400_14px/21px_var(--font-text)]">
        {FINDING_MESSAGE_PARTS.map((part) => (
          <div key={part}>
            <dt className="inline text-[var(--text-muted)]">{t(`parts.${part}`)}</dt> <dd className="inline">{message[part]}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap items-center gap-[var(--space-3)]">
        <span className="t-caption text-[var(--text-muted)]">
          {t(LOCALES.every((locale) => message.locales.includes(locale)) ? 'everyLanguage' : 'someLanguages')}
        </span>
        <ul className="flex gap-[6px]">
          {LOCALES.map((locale) => {
            const written = message.locales.includes(locale);
            const Mark = written ? Check : X;
            return (
              <li
                key={locale}
                className={`inline-flex items-center gap-[var(--space-2)] rounded-[var(--radius-pill)] border px-[var(--space-3)] [font:600_12px/18px_var(--font-text)] ${
                  written
                    ? 'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--accent)]'
                    : 'border-[var(--state-error)] text-[var(--state-error)]'
                }`}
              >
                <Mark aria-hidden="true" className="size-[12px]" />
                <span aria-hidden="true">{t(`languages.${locale}.code`)}</span>
                <span className="sr-only">{t(written ? 'written' : 'missing', { language: t(`languages.${locale}.name`) })}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
