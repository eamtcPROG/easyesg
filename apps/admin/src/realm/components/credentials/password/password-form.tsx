import { useMutation } from '@tanstack/react-query';
import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { FormCheckbox, FormPasswordField, FormSummary } from '@easyesg/ui/forms';
import { passwordMeetsPolicy } from '@easyesg/validation';
import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslations } from 'use-intl';
import { FormActions } from '~/shared/form-actions';
import { FormFields } from '~/shared/form-fields';
import { changeAdminPassword } from '../../../queries/credentials';
import { CREDENTIALS_EVENT } from '../../../tools/credentials-state';
import { PasswordRequirements } from '../../shared/password-requirements';
import { useCredentials } from '../shared/credentials-context';
import { CurrentPasswordField } from '../shared/current-password-field';

interface PasswordValues {
  currentPassword: string;
  password: string;
  terminateOtherSessions: boolean;
}

/**
 * A-19's password card, open (task 151; UC-212 step one) — the current password, a new one with OQ-51's requirements
 * shown as it is typed, and the choice to end the operator's other sessions.
 *
 * **The requirements are A-20's, shared** (`realm/components/shared/password-requirements.tsx`): the
 * policy's own evaluation, the one the api applies, so the list and the server's verdict cannot
 * disagree (§9.8).
 *
 * **Ending other sessions is opted into, and its help states the consequence** (UX-70): every other
 * browser the operator is signed in to asks for a sign-in again, and this one stays — FR-7's *other*.
 */
export function PasswordForm() {
  const t = useTranslations('realm.credentials.password');
  const tRecord = useTranslations('realm.credentials');
  const { pending, start, settle, dismiss } = useCredentials();
  const { control, handleSubmit, reset, setFocus } = useForm<PasswordValues>({
    mode: 'onTouched',
    defaultValues: { currentPassword: '', password: '', terminateOtherSessions: false },
  });
  const password = useWatch({ control, name: 'password' });
  // The trigger that opened this form is gone, so the first thing it asks for takes the focus.
  useEffect(() => setFocus('currentPassword'), [setFocus]);

  const change = useMutation({
    mutationFn: changeAdminPassword,
    onSuccess: (outcome) =>
      settle(outcome, (changed) => ({
        type: CREDENTIALS_EVENT.PASSWORD_CHANGED,
        otherSessionsTerminated: changed.otherSessionsTerminated,
      })),
    // Cleared whatever the answer: once the request is answered, the fields hold either the account's
    // password or a refused candidate for it, and neither belongs in the DOM.
    onSettled: () => reset(),
  });

  const submit = handleSubmit((values) => {
    start();
    change.mutate(values);
  });

  return (
    <form
      method="post"
      onSubmit={(event) => void submit(event)}
      noValidate
      className="flex flex-col gap-[var(--space-6)]"
    >
      <FormFields>
        <FormSummary control={control} title={tRecord('summaryTitle')} />

        <CurrentPasswordField control={control} name="currentPassword" />

        <FormPasswordField
          control={control}
          name="password"
          label={t('label')}
          autoComplete="new-password"
          revealLabel={tRecord('show')}
          concealLabel={tRecord('hide')}
          rules={{
            required: t('missing'),
            validate: (value) => passwordMeetsPolicy(value) || t('weak'),
          }}
        />

        <PasswordRequirements password={password} />

        <FormCheckbox
          control={control}
          name="terminateOtherSessions"
          label={t('terminate')}
          help={t('terminateHelp')}
        />
      </FormFields>

      <FormActions>
        <Button type="submit" busy={pending}>
          {t('submit')}
        </Button>
        <Button type="button" variant={BUTTON_VARIANT.SECONDARY} disabled={pending} onClick={dismiss}>
          {tRecord('cancel')}
        </Button>
      </FormActions>
    </form>
  );
}
