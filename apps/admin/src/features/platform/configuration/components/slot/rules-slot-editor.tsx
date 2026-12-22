import { useMutation, useQueryClient } from '@tanstack/react-query';
import { API_OUTCOME, type ApiFailure, type RulesSlot } from '@easyesg/contracts';
import { Button, useDismissible } from '@easyesg/ui';
import { FormSummary, FormTextArea } from '@easyesg/ui/forms';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslations } from 'use-intl';
import { ExpiringRefusal } from '~/realm/components/shared/expiring-refusal';
import { FormActions } from '~/shared/form-actions';
import { RULES_CONSOLE_QUERY_KEY, publishRules } from '../../queries/rules-console';
import { draftOf, readDraft } from '../../tools/rules-draft';

interface SlotDraft {
  readonly text: string;
}

/**
 * One slot of a family, edited (task 67.8; UC-80 … UC-82): the artefact as the store holds it, changed as text and
 * published for the window it was read in, against the revision read. **Keyed by the board on the revision**, so a
 * publication remounts it with what is in force. A text that is not a JSON object is named at the field, as it is typed
 * (`onChange`), and in the summary a refused submission raises; what the family's reader refuses is the api's refusal.
 *
 * The text is a bound field (`@easyesg/ui/forms`), so its id, its error and its summary entry come from one `control`.
 * The refusal is one value with a lifecycle, cleared on the next submission — a `useState`, because nothing else moves
 * with it.
 */
export function RulesSlotEditor({ slot }: { readonly slot: RulesSlot }) {
  const t = useTranslations('platform.rules.slot');
  const queryClient = useQueryClient();
  const { control, handleSubmit } = useForm<SlotDraft>({
    mode: 'onChange',
    defaultValues: { text: draftOf(slot.payload) },
  });
  const [failure, setFailure] = useState<ApiFailure | null>(null);
  const [shownFailure, dismissFailure] = useDismissible(failure);

  const { mutate: publish, isPending } = useMutation({
    mutationFn: publishRules,
    onSuccess: async (outcome) => {
      if (outcome.status !== API_OUTCOME.Ok) {
        setFailure(outcome);
        return;
      }
      await queryClient.invalidateQueries({ queryKey: RULES_CONSOLE_QUERY_KEY });
    },
  });

  const submit = handleSubmit(({ text }) => {
    const read = readDraft(text);
    // The field's rule has already refused a fault; this narrows the read for the compiler.
    if (!('payload' in read)) return;
    setFailure(null);
    publish({
      family: slot.family,
      scope: slot.scope,
      payload: read.payload,
      validFrom: slot.validFrom,
      validTo: slot.validTo,
      expectedRevision: slot.revision,
    });
  });

  return (
    <form
      method="post"
      noValidate
      className="flex flex-col gap-[var(--space-5)]"
      onSubmit={(event) => void submit(event)}
    >
      <FormSummary control={control} title={t('summaryTitle')} />
      <FormTextArea
        control={control}
        name="text"
        label={t('label', { scope: slot.scope, revision: slot.revision })}
        help={
          slot.validFrom === null && slot.validTo === null
            ? t('undated')
            : t('window', { from: slot.validFrom ?? t('always'), to: slot.validTo ?? t('open') })
        }
        rows={14}
        spellCheck={false}
        rules={{
          validate: (text) => {
            const read = readDraft(text);
            return 'fault' in read ? t(`faults.${read.fault}`) : true;
          },
        }}
      />
      <FormActions>
        <Button type="submit" busy={isPending}>
          {t('publish')}
        </Button>
      </FormActions>
      {shownFailure === null ? null : (
        <ExpiringRefusal failure={shownFailure} title={t('problemTitle')} fallback={t('problemBody')} onDismiss={dismissFailure} />
      )}
    </form>
  );
}
