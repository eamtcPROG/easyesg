import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { FormSummary } from '@easyesg/ui/forms';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslations } from 'use-intl';
import { FormActions } from '~/shared/form-actions';
import { FormFields } from '~/shared/form-fields';
import { useCredentials } from './credentials-context';
import { CurrentPasswordField } from './current-password-field';

interface ReauthValues {
  password: string;
}

/**
 * **Admission test** (`shared-admission-test`): the second factor's card and the recovery codes' both open on it.
 *
 * What an act is about to do, the current password, and the press that runs it (task 294, S-28's shape) — starting a
 * re-enrolment, or issuing a set of codes. Which of them is the caller's to say and to run.
 *
 * **The password never outlives the answer**: `clear` empties the field whatever the api says, because after a refusal it
 * is a live credential sitting in the DOM.
 */
export function ReauthForm({
  help,
  submitLabel,
  onConfirm,
}: {
  readonly help: string;
  readonly submitLabel: string;
  readonly onConfirm: (input: { readonly password: string; readonly clear: () => void }) => void;
}) {
  const t = useTranslations('realm.credentials');
  const { pending, start, dismiss } = useCredentials();
  const { control, handleSubmit, reset, setFocus } = useForm<ReauthValues>({
    mode: 'onTouched',
    defaultValues: { password: '' },
  });
  // The trigger that opened this form is gone, so the first thing it asks for takes the focus.
  useEffect(() => setFocus('password'), [setFocus]);

  const submit = handleSubmit(({ password }) => {
    start();
    onConfirm({ password, clear: () => reset() });
  });

  return (
    <form method="post" onSubmit={(event) => void submit(event)} noValidate className="flex flex-col gap-[var(--space-6)]">
      <p className="t-body">{help}</p>
      <FormFields>
        <FormSummary control={control} title={t('summaryTitle')} />
        <CurrentPasswordField control={control} name="password" />
      </FormFields>
      <FormActions>
        <Button type="submit" busy={pending}>
          {submitLabel}
        </Button>
        <Button type="button" variant={BUTTON_VARIANT.SECONDARY} disabled={pending} onClick={dismiss}>
          {t('cancel')}
        </Button>
      </FormActions>
    </form>
  );
}
