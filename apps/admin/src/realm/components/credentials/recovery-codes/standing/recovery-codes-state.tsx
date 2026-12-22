import { STATUS_MEANING, StatusChip, type StatusMeaning } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { RECOVERY_CODES_STANDING, type CodesStanding } from '../../../../tools/recovery-codes-standing';

/** With no code left, or none ever issued, a lost authenticator leaves the operator no way in: it wants a look. */
const MEANING_OF: Readonly<Record<CodesStanding['kind'], StatusMeaning>> = {
  [RECOVERY_CODES_STANDING.NONE_ISSUED]: STATUS_MEANING.ATTENTION,
  [RECOVERY_CODES_STANDING.EXHAUSTED]: STATUS_MEANING.ATTENTION,
  [RECOVERY_CODES_STANDING.REMAINING]: STATUS_MEANING.DONE,
};

/** The recovery-code card's pill (task 294): whether the operator holds a way in without their authenticator. */
export function RecoveryCodesState({ standing }: { readonly standing: CodesStanding }) {
  const t = useTranslations('realm.credentials.recoveryCodes');

  return <StatusChip meaning={MEANING_OF[standing.kind]}>{t('state', { standing: standing.kind })}</StatusChip>;
}
