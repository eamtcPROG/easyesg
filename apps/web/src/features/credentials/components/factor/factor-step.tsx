'use client';

import { BUTTON_VARIANT } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { successNotice } from '@/lib/notice';
import { disableTotpAction, reissueRecoveryCodesAction } from '../../actions/actions';
import { CODES_ORIGIN, CREDENTIALS_EVENT, CREDENTIALS_SECTION, CREDENTIALS_STAGE } from '../../tools/credentials-state';
import { FACTOR_MESSAGES } from '../shared/credentials-messages';
import { useCredentials } from '../shared/credentials-context';
import { ReauthForm } from '../shared/reauth-form';
import { RowNotice } from '../shared/row-notice';
import { EnrolmentStart } from './enrolment-start';
import { FactorEnrolment } from './factor-enrolment';
import { RecoveryCodes } from './recovery-codes';
import { StepHeading } from './step-heading';
import styles from '../styles/credentials.module.css';

/**
 * The factor row, open: whichever of its five steps the screen's stage names. Three ask for the current password
 * before they act (§12.5.6's re-authentication row) — beginning an enrolment, turning the factor off, issuing new
 * codes — and **confirming an enrolment does not**: `begin` took it moments ago, and a current code from the secret
 * just issued is stronger evidence for the thing being proved.
 *
 * **No outcome is read here** (28 Aug 2026): each action says what to run and what a success *means*; `perform` owns
 * the refusal, which `RowNotice` draws above this.
 *
 * **Which step this is, is the row's to draw** (task 289): its strip stands between the row's summary and this.
 */
export function FactorStep() {
  return (
    <>
      {/* What just happened, then the step — a refusal read beside its form. */}
      <RowNotice section={CREDENTIALS_SECTION.FACTOR} />
      <FactorStepBody />
    </>
  );
}

/** The step itself — one arm per stage of the factor's row. */
function FactorStepBody() {
  const t = useTranslations(FACTOR_MESSAGES);
  const { stage, perform, succeeded } = useCredentials();
  const section = CREDENTIALS_SECTION.FACTOR;

  switch (stage.kind) {
    case CREDENTIALS_STAGE.BEGINNING_ENROLMENT:
      return <EnrolmentStart />;

    case CREDENTIALS_STAGE.ENROLLING:
      return <FactorEnrolment secret={stage.secret} enrolmentUri={stage.enrolmentUri} />;

    case CREDENTIALS_STAGE.DISABLING_FACTOR:
      return (
        <ReauthForm
          section={section}
          help={t('disableHelp')}
          submitLabel={t('disableSubmit')}
          variant={BUTTON_VARIANT.DESTRUCTIVE}
          onConfirm={({ password, clear }) =>
            perform({
              section,
              action: () => disableTotpAction({ password }),
              onSuccess: () => succeeded({ title: t('disabledTitle'), body: t('disabledBody') }),
              clear,
            })
          }
        />
      );

    case CREDENTIALS_STAGE.REISSUING_CODES:
      return (
        <div className={styles.step}>
          <StepHeading>{t('beginHeading')}</StepHeading>
          <ReauthForm
            section={section}
            help={t('reissueHelp')}
            submitLabel={t('reissueSubmit')}
            onConfirm={({ password, clear }) =>
              perform({
                section,
                action: () => reissueRecoveryCodesAction({ password }),
                onSuccess: (issued) => ({
                  type: CREDENTIALS_EVENT.CODES_ISSUED,
                  codes: issued.recoveryCodes,
                  origin: CODES_ORIGIN.REISSUE,
                  notice: successNotice({ copy: { title: t('codesTitle'), body: t('codesBody') } }),
                }),
                clear,
              })
            }
          />
        </div>
      );

    case CREDENTIALS_STAGE.SHOWING_CODES:
      return <RecoveryCodes codes={stage.codes} />;

    default:
      // Every other stage belongs to another row; the factor row is not open in any of them.
      return null;
  }
}
