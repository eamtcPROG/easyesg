import { useMutation, useQueryClient } from '@tanstack/react-query';
import { API_OUTCOME, type ApiFailure } from '@easyesg/contracts';
import type { Locale } from '@easyesg/i18n';
import { BUTTON_VARIANT, Button, Dialog, TextField } from '@easyesg/ui';
import { useState } from 'react';
import { useTranslations } from 'use-intl';
import { RefusalCallout } from '~/realm/components/shared/refusal-callout';
import { HELP_SEARCHES_QUERY_KEY, chooseHelpSearchChip } from '../../../queries/help-searches';
import { HELP_SEARCHES_MESSAGES } from '../shared/help-searches-messages';

/** A chip's longest label — the api's bound, which refuses more. */
const LABEL_MAX = 200;

/**
 * *Show to readers* (task 232; the task-232 row (4)) — the chip a listed search becomes, written as readers will see it.
 * **It starts from the recorded words**, folded, so the operator restores the marks and the capital the folding took; the
 * chip searches what is written here. Saved, it is on S-32 at once and on A-08's log, and the dialogue closes; refused —
 * a sixth chip, words chosen meanwhile — the api's words stand in the dialogue until the next save.
 */
export function ChooseChipDialog({
  locale,
  words,
  onClose,
}: {
  readonly locale: Locale;
  readonly words: string;
  readonly onClose: () => void;
}) {
  const t = useTranslations(`${HELP_SEARCHES_MESSAGES}.choose`);
  const tChrome = useTranslations('chrome.dialog');
  const queryClient = useQueryClient();
  // The field's own draft, which nothing else moves with.
  const [label, setLabel] = useState(words);
  const [failure, setFailure] = useState<ApiFailure | null>(null);

  const { mutate: save, isPending } = useMutation({
    mutationFn: chooseHelpSearchChip,
    onSuccess: async (outcome) => {
      if (outcome.status !== API_OUTCOME.Ok) {
        setFailure(outcome);
        return;
      }
      await queryClient.invalidateQueries({ queryKey: HELP_SEARCHES_QUERY_KEY });
      onClose();
    },
  });

  return (
    <Dialog
      open
      onClose={onClose}
      title={t('title')}
      description={t('lede', { words })}
      closeLabel={tChrome('close')}
      footer={
        <>
          <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button
            type="button"
            busy={isPending}
            disabled={label.trim() === ''}
            onClick={() => {
              setFailure(null);
              save({ locale, words, label });
            }}
          >
            {t('save')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-[var(--space-4)]">
        <TextField
          label={t('label')}
          help={t('help')}
          value={label}
          maxLength={LABEL_MAX}
          autoComplete="off"
          onChange={(event) => setLabel(event.target.value)}
        />
        {failure === null ? null : <RefusalCallout failure={failure} title={t('problemTitle')} fallback={t('problemBody')} />}
      </div>
    </Dialog>
  );
}
