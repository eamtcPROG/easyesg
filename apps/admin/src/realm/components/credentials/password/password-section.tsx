import { useTranslations } from 'use-intl';
import { CREDENTIALS_SECTION, CREDENTIALS_STAGE } from '../../../tools/credentials-state';
import { CredentialCard } from '../shared/credential-card';
import { useCredentials } from '../shared/credentials-context';
import { PasswordForm } from './password-form';

/**
 * A-19's password card (tasks 151, 294; UC-212 step one), which opens on the change. **It carries no pill**: every
 * operator account holds a password, and nothing the console reads says anything else about it.
 */
export function PasswordSection() {
  const t = useTranslations('realm.credentials.password');
  const { stage } = useCredentials();

  return (
    <CredentialCard
      section={CREDENTIALS_SECTION.PASSWORD}
      title={t('heading')}
      description={t('description')}
      trigger={{ label: t('submit'), stage: CREDENTIALS_STAGE.CHANGING_PASSWORD }}
    >
      {stage.kind === CREDENTIALS_STAGE.CHANGING_PASSWORD ? <PasswordForm /> : null}
    </CredentialCard>
  );
}
