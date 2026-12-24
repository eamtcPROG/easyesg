'use client';

import { useTranslations } from 'next-intl';
import { beginTotpEnrolmentAction } from '../../actions/actions';
import { CREDENTIALS_EVENT, CREDENTIALS_SECTION } from '../../tools/credentials-state';
import { FACTOR_MESSAGES } from '../shared/credentials-messages';
import { useCredentials } from '../shared/credentials-context';
import { ReauthForm } from '../shared/reauth-form';
import styles from '../styles/credentials.module.css';
import { EnrolmentNeeds } from './enrolment-needs';
import { StepHeading } from './step-heading';

/**
 * The enrolment's first step (`design_spec.md` S-28; task 289): the current password, and beside it what the next two
 * steps will ask for.
 *
 * **An account that holds no password is told what comes next instead** — it signs in through a provider, nothing asks it
 * for one, and *enter your password* would name a field that is not there.
 */
export function EnrolmentStart() {
  const t = useTranslations(FACTOR_MESSAGES);
  const { asksPassword, perform } = useCredentials();
  const section = CREDENTIALS_SECTION.FACTOR;

  return (
    <div className={styles.columns}>
      <div className={styles.step}>
        <StepHeading>{t('beginHeading')}</StepHeading>
        <ReauthForm
          section={section}
          help={asksPassword ? t('beginHelp') : t('beginHelpNoPassword')}
          submitLabel={t('beginSubmit')}
          onConfirm={({ password, clear }) =>
            perform({
              section,
              action: () => beginTotpEnrolmentAction({ password }),
              // The secret on screen IS the feedback; a success notice beside it would narrate what the reader sees.
              onSuccess: (offer) => ({ type: CREDENTIALS_EVENT.ENROLMENT_OFFERED, ...offer }),
              clear,
            })
          }
        />
      </div>
      <EnrolmentNeeds />
    </div>
  );
}
