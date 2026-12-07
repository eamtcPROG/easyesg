'use client';

import { MEMBERSHIP_ROLE } from '@easyesg/contracts';
import { useFormatter, useTranslations } from 'next-intl';
import { ACCESS_ROW_KIND, type AccessRow } from '../../../tools/access';
import { FIRM_ARM, clientsOf, followsEveryClient } from '../../../tools/firm-staff';
import { ACCESS_MESSAGES } from '../../shared/access-messages';
import { useAccess } from '../../shared/access-context';

/**
 * Which of an advisory firm's clients this person may enter (task 116.6; FR-191; `design_spec.md` S-16's firm half).
 *
 * **The administrator's row says every active client**, since no scope binds them (182/144), and carries no control.
 * **Everyone else's says theirs, or none** — a colleague just invited, and a client that has just become active, are
 * reachable by nobody until the administrator adds them (FR-191 AC-5). An invitation holds no account a scope can name,
 * so it is none too. What the cell says is never what keeps anyone out: entry checks the scope itself (117.1).
 *
 * **A monitoring organization's officer with no limit says every client** (task 245.3; FR-214's default), which a
 * firm's colleague never is.
 */
export function ClientsCell({ row }: { readonly row: AccessRow }) {
  const t = useTranslations(`${ACCESS_MESSAGES}.clients`);
  const format = useFormatter();
  const { firm } = useAccess();

  if (row.kind === ACCESS_ROW_KIND.MEMBER && row.role === MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR) {
    return t('every');
  }
  if (row.kind === ACCESS_ROW_KIND.INVITATION) return t('none');
  if (firm.arm === FIRM_ARM.UNREADABLE) return t('unreadable');
  if (followsEveryClient({ region: firm, accountId: row.accountId })) return t('everyFollowed');

  const clients = clientsOf({ region: firm, accountId: row.accountId });
  return clients.length === 0
    ? t('none')
    : format.list(
        clients.map((client) => client.name ?? t('unnamed')),
        'enumeration',
      );
}
