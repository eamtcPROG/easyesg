import { useMutation } from '@tanstack/react-query';
import { STATUS_MEANING, StatusChip } from '@easyesg/ui';
import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import { beginAdminReenrolment } from '../../../../queries/credentials';
import { CREDENTIALS_EVENT, CREDENTIALS_SECTION, CREDENTIALS_STAGE } from '../../../../tools/credentials-state';
import { CredentialCard } from '../../shared/credential-card';
import { useCredentials } from '../../shared/credentials-context';
import { ReauthForm } from '../../shared/reauth-form';
import { FactorEnrolment } from '../enrolment/factor-enrolment';

/**
 * A-19's second-factor card (tasks 151, 294; UC-212 step two) — the factor in force at rest, the current password asked
 * before a secret is staged, or the staged secret awaiting its code.
 *
 * **There is no "off"**: a second factor is mandatory on this surface (FR-75), so the pill always says one is in force
 * and the card offers only its replacement, where S-28 offers enabling and disabling. **The factor in force keeps signing
 * the operator in until a code from the new authenticator confirms it** — the card says so at rest, because it is what
 * makes starting a re-enrolment safe to try.
 */
export function FactorSection() {
  const t = useTranslations('realm.credentials.factor');
  const { stage, settle } = useCredentials();

  const begin = useMutation({
    mutationFn: beginAdminReenrolment,
    // The password that opened the enrolment goes with it: the confirming step sends it again, and it is typed once.
    onSuccess: (outcome, { password }) =>
      settle(outcome, (offer) => ({ type: CREDENTIALS_EVENT.ENROLMENT_OFFERED, offer, password })),
  });

  const opened = (): ReactNode => {
    switch (stage.kind) {
      case CREDENTIALS_STAGE.BEGINNING_ENROLMENT:
        return (
          <ReauthForm
            help={t('beginHelp')}
            submitLabel={t('beginSubmit')}
            onConfirm={({ password, clear }) => begin.mutate({ password }, { onSettled: clear })}
          />
        );
      case CREDENTIALS_STAGE.ENROLLING:
        return <FactorEnrolment offer={stage.offer} password={stage.password} />;
      default:
        return null;
    }
  };

  return (
    <CredentialCard
      section={CREDENTIALS_SECTION.FACTOR}
      title={t('heading')}
      description={t('description')}
      state={<StatusChip meaning={STATUS_MEANING.DONE}>{t('state')}</StatusChip>}
      trigger={{ label: t('begin'), stage: CREDENTIALS_STAGE.BEGINNING_ENROLMENT }}
    >
      {opened()}
    </CredentialCard>
  );
}
