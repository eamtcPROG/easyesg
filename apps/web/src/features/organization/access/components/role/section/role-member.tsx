'use client';

import { useTranslations } from 'next-intl';
import { ACCESS_ROW_KIND, isLastAdministrator } from '../../../tools/access';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { useAccess } from '../../shared/access-context';
import { AccessDialog } from '../../shared/access-dialog';
import { ACCESS_MESSAGES } from '../../shared/access-messages';
import { usePeople } from '../../shared/people-context';
import { RoleForm } from '../form/role-form';
import { ROLE_REASON, RoleNotice } from '../states/role-notice';

/**
 * A member's role, changed from their row's ⋯ (UC-62, UC-64; task 289) — a dialogue over the list, open while the
 * address names it with the membership (`?panel=role&person=…`, UX-4). This picks its arm; the form is the one with
 * something to press.
 *
 * **Looked for among the rows on this page**, since a row is how the dialogue is opened: an address naming an
 * invitation, whose role is a promise already sent, or someone not on the page opens the state saying so rather than a
 * form the api would refuse. **The only administrator is told why** (FR-60), and what would let it change.
 */
export function RoleMember() {
  const t = useTranslations(`${ACCESS_MESSAGES}.roleDialog`);
  const { panel, rolePerson } = useAccess();
  const { page } = usePeople();
  const row = page.rows.find((entry) => entry.kind === ACCESS_ROW_KIND.MEMBER && entry.id === rolePerson);

  if (row === undefined || row.kind !== ACCESS_ROW_KIND.MEMBER) {
    return (
      <AccessDialog panel={ACCESS_PANEL.ROLE} title={t('headingAnyone')}>
        <RoleNotice reason={ROLE_REASON.UNKNOWN_PERSON} />
      </AccessDialog>
    );
  }
  if (isLastAdministrator({ administrators: page.administrators, row })) {
    return (
      <AccessDialog panel={ACCESS_PANEL.ROLE} title={t('heading', { name: row.displayName })}>
        <RoleNotice reason={ROLE_REASON.ONLY_ADMINISTRATOR} />
      </AccessDialog>
    );
  }
  // Keyed on the opening and the person, so each opening starts from their role as the page was read: the form lives
  // outside the dialogue's content, which unmounts on close.
  return <RoleForm key={panel === ACCESS_PANEL.ROLE ? row.id : 'closed'} row={row} />;
}
