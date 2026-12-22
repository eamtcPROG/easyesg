import { useMutation } from '@tanstack/react-query';
import type { AdminEnrolment } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button, EnrolmentCode } from '@easyesg/ui';
import { FormCodeField, FormSummary } from '@easyesg/ui/forms';
import { useForm } from 'react-hook-form';
import { useTranslations } from 'use-intl';
import { FormActions } from '~/shared/form-actions';
import { confirmAdminReenrolment } from '../../../../queries/credentials';
import { CREDENTIALS_EVENT } from '../../../../tools/credentials-state';
import { useCredentials } from '../../shared/credentials-context';
import { useFocusOnArrival } from '../../shared/use-focus-on-arrival';

interface CodeForm {
  code: string;
}

/**
 * A-19's *enrolling* state (task 151) — the Enrolment code component, the symbol beside the secret it
 * encodes (§11.5, task 143), and the code from the new authenticator that puts it in force.
 *
 * **The confirmation carries the current password as well as the code** (§12.5.6's task-144 row), so a
 * stolen session alone never completes one. The step before this one asked for it and the stage kept it, so it is
 * typed once.
 *
 * **Abandoning is the screen's, not the api's.** The staged secret stays staged, and starting again
 * replaces it with a new one — so leaving costs nothing, and the authenticator in force is untouched
 * either way.
 */
export function FactorEnrolment({ offer, password }: { readonly offer: AdminEnrolment; readonly password: string }) {
  const t = useTranslations('realm.credentials.factor');
  const tRecord = useTranslations('realm.credentials');
  const { pending, start, settle, dismiss } = useCredentials();
  // The symbol and its instructions are read first, so the step's own first line takes the focus and the code does not.
  const arrival = useFocusOnArrival<HTMLSpanElement>();
  const { control, handleSubmit, reset } = useForm<CodeForm>({
    mode: 'onTouched',
    defaultValues: { code: '' },
  });

  const confirm = useMutation({
    mutationFn: confirmAdminReenrolment,
    onSuccess: (outcome) => settle(outcome, () => ({ type: CREDENTIALS_EVENT.FACTOR_REPLACED })),
    // A code rotates every thirty seconds, so a refused one can never be retried — cleared either way.
    onSettled: () => reset(),
  });

  const submit = handleSubmit(({ code }) => {
    start();
    confirm.mutate({ password, code });
  });

  return (
    <form
      method="post"
      onSubmit={(event) => void submit(event)}
      noValidate
      className="flex flex-col gap-[var(--space-6)]"
    >
      <FormSummary control={control} title={tRecord('summaryTitle')} />

      {/* "Scan or enter" is true of this arm because the contract always carries the URI. */}
      <EnrolmentCode
        uri={offer.uri}
        secret={offer.secret}
        heading={
          <span ref={arrival} tabIndex={-1}>
            {t('enrolmentHeading')}
          </span>
        }
        help={t('enrolmentHelp')}
        symbolLabel={t('symbolLabel')}
      />

      {/* Not focused on arrival: the QR and its instructions above are read first (CodeField's docblock). */}
      <FormCodeField
        control={control}
        name="code"
        label={t('codeLabel')}
        help={t('codeHelp')}
        // eslint-disable-next-line jsx-a11y/no-autofocus -- turns CodeField's autofocus off, never on
        autoFocus={false}
        rules={{ required: t('codeMissing') }}
      />

      <FormActions>
        <Button type="submit" busy={pending}>
          {t('confirm')}
        </Button>
        <Button type="button" variant={BUTTON_VARIANT.SECONDARY} disabled={pending} onClick={dismiss}>
          {tRecord('cancel')}
        </Button>
      </FormActions>
    </form>
  );
}
