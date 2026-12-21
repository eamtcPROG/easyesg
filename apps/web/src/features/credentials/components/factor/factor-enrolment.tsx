'use client';

import { BUTTON_VARIANT, Button, EnrolmentKey, EnrolmentSymbol } from '@easyesg/ui';
import { FormCodeField, FormSummary } from '@easyesg/ui/forms';
import { useForm } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import { successNotice } from '@/lib/notice';
import { confirmTotpEnrolmentAction } from '../../actions/actions';
import { CODES_ORIGIN, CREDENTIALS_EVENT, CREDENTIALS_SECTION } from '../../tools/credentials-state';
import { FACTOR_MESSAGES } from '../shared/credentials-messages';
import { useCredentials, useSectionBusy } from '../shared/credentials-context';
import styles from '../styles/credentials.module.css';
import { CopyButton } from './copy-button';
import { StepHeading } from './step-heading';

/**
 * The enrolment's second step (`design_spec.md` S-28; task 289): two boxes of one size — the QR symbol to scan, with the
 * key it encodes under it, and the first code the authenticator produces. **Enrolment is not complete until that code is
 * returned** (UC-193), and the secret on screen is the only copy that will ever exist, so *Cancel* is a designed exit.
 *
 * **The symbol and the key are the Enrolment code's own two parts** (§11.5, tasks 143 and 289), set out here because
 * *Can't scan it?* stands between them: the key is beside the symbol whichever way the reader goes, never behind a press.
 *
 * No `CredentialSubmit`: this form exists only after the begin step's answer, so never before hydration.
 */
interface EnrolmentForm {
  code: string;
}

export function FactorEnrolment({ secret, enrolmentUri }: { readonly secret: string; readonly enrolmentUri: string }) {
  const t = useTranslations(FACTOR_MESSAGES);
  const tForms = useTranslations('forms');
  const { perform, dismiss } = useCredentials();
  const busy = useSectionBusy(CREDENTIALS_SECTION.FACTOR);
  const { control, handleSubmit, reset } = useForm<EnrolmentForm>({ mode: 'onSubmit', defaultValues: { code: '' } });

  const confirm = handleSubmit((values) =>
    perform({
      section: CREDENTIALS_SECTION.FACTOR,
      action: () => confirmTotpEnrolmentAction({ code: values.code }),
      onSuccess: (issued) => ({
        type: CREDENTIALS_EVENT.CODES_ISSUED,
        codes: issued.recoveryCodes,
        origin: CODES_ORIGIN.ENROLMENT,
        notice: successNotice({ copy: { title: t('enabledTitle'), body: t('enabledBody') } }),
      }),
      // Cleared on a refusal too: a code rotates, so a rejected one can never be retried and leaving it invites that.
      clear: () => reset(),
    }),
  );

  return (
    <form method="post" onSubmit={(event) => void confirm(event)} noValidate className={styles.form}>
      <FormSummary control={control} title={tForms('summaryTitle')} />
      <div className={`${styles.columns} ${styles.tasks}`}>
        <div className={styles.task}>
          <StepHeading>
            <TaskNumber>{1}</TaskNumber>
            {t('scanHeading')}
          </StepHeading>
          <p className={styles.stepHelp}>{t('scanHelp')}</p>
          <div className={styles.box}>
            <EnrolmentSymbol uri={enrolmentUri} label={t('symbolLabel')} />
            <p className={styles.boxNote}>{t('cannotScan')}</p>
          </div>
          {/* Copied for an authenticator set up by hand — on a desktop, or where the camera cannot reach the screen. The
              printed key stays the fallback where the clipboard is refused. */}
          <EnrolmentKey secret={secret} action={<CopyButton value={secret} label={t('copy')} name={t('copyKey')} />} />
        </div>
        <div className={styles.task}>
          <h3 className={styles.stepHeading}>
            <TaskNumber>{2}</TaskNumber>
            {t('enterHeading')}
          </h3>
          <p className={styles.stepHelp}>{t('enterHelp')}</p>
          <div className={styles.box}>
            {/* Not focused on arrival: the QR and its instructions are read first (CodeField's docblock). */}
            <FormCodeField
              control={control}
              name="code"
              label={t('codeLabel')}
              help={t('codeHelp')}
              className={styles.code}
              // eslint-disable-next-line jsx-a11y/no-autofocus -- turns CodeField's autofocus off, never on
              autoFocus={false}
              rules={{ required: t('codeMissing') }}
            />
          </div>
          <div className={styles.actions}>
            <Button type="submit" busy={busy}>
              {t('confirm')}
            </Button>
            <Button type="button" variant={BUTTON_VARIANT.SUBTLE} disabled={busy} onClick={dismiss}>
              {t('abandon')}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}

/** Which of the step's two things comes first — drawn alone, since the headings are read in that order. */
function TaskNumber({ children }: { readonly children: number }) {
  return (
    <span className={styles.taskNumber} aria-hidden="true">
      {children}
    </span>
  );
}
