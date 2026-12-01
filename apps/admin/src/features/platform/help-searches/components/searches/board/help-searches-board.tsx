import { useQuery } from '@tanstack/react-query';
import { ADMIN_PERMISSION, type HelpSearchConsole } from '@easyesg/contracts';
import { LOCALES } from '@easyesg/i18n';
import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { useMemo, useState } from 'react';
import { useTranslations } from 'use-intl';
import { adminSessionQuery } from '~/realm/queries/session';
import type { HelpSearchesSearch } from '../../../tools/help-searches-search';
import { ChooseChipDialog } from '../choose/choose-chip-dialog';
import { ChosenChips } from '../chips/chosen-chips';
import { FrequentSearches } from '../lists/frequent-searches';
import { UnansweredSearches } from '../lists/unanswered-searches';
import { HELP_SEARCHES_MESSAGES } from '../shared/help-searches-messages';

/**
 * A-23's board, ready (task 232; `design_spec.md` §5.2 A-23): the header with the window and the help language, the
 * searches S-32 shows, then the frequent and the unanswered searches of the last thirty days. **Choosing and removing are
 * drawn only for an operator whose roles may publish content** (the task-232 row (4)) — presentation; the api judges every
 * write. The words a search is listed under are folded, as recorded; what a chip reads is the operator's to write, in the
 * dialogue a row's *Show to readers* opens.
 */
export function HelpSearchesBoard({
  searches,
  onSearchChange,
}: {
  readonly searches: HelpSearchConsole;
  readonly onSearchChange: (next: HelpSearchesSearch) => void;
}) {
  const t = useTranslations(HELP_SEARCHES_MESSAGES);
  const { data: operator } = useQuery(adminSessionQuery);
  const canPublish = operator?.permissions.includes(ADMIN_PERMISSION.CONTENT_PUBLISH) ?? false;
  // The words whose chip is being written — one value, the dialogue open exactly while it holds some.
  const [choosing, setChoosing] = useState<string | null>(null);
  // Memoized: both lists' columns depend on it, and a fresh set each render would rebuild them every time.
  const chosenWords = useMemo(() => new Set(searches.chips.map((chip) => chip.words)), [searches.chips]);
  const choose = canPublish ? setChoosing : null;

  return (
    <section aria-labelledby="help-searches-title" className="flex flex-col gap-[var(--space-6)]">
      <header className="flex flex-wrap items-end justify-between gap-[var(--space-4)]">
        <div className="flex flex-col gap-[var(--space-1)]">
          <h1 id="help-searches-title" className="t-heading-1">
            {t('title')}
          </h1>
          <p className="t-body text-[var(--text-muted)]">{t('lede')}</p>
          <p className="t-caption text-[var(--text-muted)]">{t('window', { from: searches.from, to: searches.to })}</p>
        </div>
        <div role="group" aria-label={t('language')} className="flex flex-wrap gap-[var(--space-2)]">
          {LOCALES.map((locale) => (
            <Button
              key={locale}
              type="button"
              variant={locale === searches.locale ? BUTTON_VARIANT.PRIMARY : BUTTON_VARIANT.SECONDARY}
              aria-pressed={locale === searches.locale}
              onClick={() => onSearchChange({ locale })}
            >
              {t(`locales.${locale}`)}
            </Button>
          ))}
        </div>
      </header>

      <ChosenChips chips={searches.chips} canRemove={canPublish} />
      <FrequentSearches rows={searches.frequent} chosen={chosenWords} onChoose={choose} />
      <UnansweredSearches rows={searches.unanswered} chosen={chosenWords} onChoose={choose} />

      {choosing === null ? null : (
        <ChooseChipDialog locale={searches.locale} words={choosing} onClose={() => setChoosing(null)} />
      )}
    </section>
  );
}
