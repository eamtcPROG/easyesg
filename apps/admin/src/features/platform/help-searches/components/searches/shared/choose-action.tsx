import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { HELP_SEARCHES_MESSAGES } from './help-searches-messages';

/**
 * A listed search's action (task 232) — *Show to readers*, which opens the dialogue that writes its chip, or a line saying
 * it is shown already. **In `shared/` on one test: is it read by more than one sibling?** The frequent and the
 * unanswered lists both end their rows with it. Nothing is drawn for an operator who may not publish.
 */
export function ChooseAction({
  words,
  shown,
  onChoose,
}: {
  readonly words: string;
  /** Whether a chip in this language was chosen from these words already. */
  readonly shown: boolean;
  /** Opens the dialogue for these words, or `null` where the operator may not publish. */
  readonly onChoose: ((words: string) => void) | null;
}) {
  const t = useTranslations(`${HELP_SEARCHES_MESSAGES}.lists`);
  if (shown) return <span className="t-caption text-[var(--text-muted)]">{t('shown')}</span>;
  if (onChoose === null) return null;
  return (
    <Button
      type="button"
      variant={BUTTON_VARIANT.SECONDARY}
      aria-label={t('chooseLabel', { words })}
      onClick={() => onChoose(words)}
    >
      {t('choose')}
    </Button>
  );
}
