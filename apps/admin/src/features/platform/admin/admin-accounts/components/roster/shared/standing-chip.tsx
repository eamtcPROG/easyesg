import { ADMIN_STANDING, type AdminStanding } from '@easyesg/contracts';
import { STATUS_MEANING, StatusChip, type StatusMeaning } from '@easyesg/ui';
import { useTranslations } from 'use-intl';

/**
 * **Admission test** (`shared-admission-test`): read by more than one part of the account region —
 * the table's state column and the record — and by nothing outside it.
 *
 * A row's state as a chip (task 67.4), by meaning (`STATUS_MEANING`): an active account is in force; a lock and a
 * suspension keep a person out; an invitation waits on its reader; a lapsed link and a removal are over.
 */
const MEANING_OF: Readonly<Record<AdminStanding, StatusMeaning>> = {
  [ADMIN_STANDING.ACTIVE]: STATUS_MEANING.DONE,
  [ADMIN_STANDING.LOCKED]: STATUS_MEANING.PROBLEM,
  [ADMIN_STANDING.SUSPENDED]: STATUS_MEANING.PROBLEM,
  [ADMIN_STANDING.REMOVED]: STATUS_MEANING.INACTIVE,
  [ADMIN_STANDING.INVITED]: STATUS_MEANING.WAITING,
  [ADMIN_STANDING.LAPSED]: STATUS_MEANING.INACTIVE,
};

export function StandingChip({ standing }: { readonly standing: AdminStanding }) {
  const t = useTranslations('platform.accounts.standing');
  return <StatusChip meaning={MEANING_OF[standing]}>{t(standing)}</StatusChip>;
}
