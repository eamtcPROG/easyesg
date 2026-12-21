'use client';

import { ConsequenceDialogue } from '@easyesg/ui';
import { ACCESS_MESSAGES } from '../../shared/access-messages';
import { useTranslations } from 'next-intl';
import { useAccess } from '../../shared/access-context';
import { usePeople } from '../../shared/people-context';
import { CONFIRMATION } from '../../../tools/access-state';
import { removeMemberAction, revokeInvitationAction } from '../../../actions/actions';

/**
 * UC-61 and UC-63's confirmations — one dialogue, two consequences.
 *
 * Not two components: the anatomy is identical (UX-70's named object, the consequence, the two
 * actions) and only the sentences differ, which is what message keys are for. What is NOT shared is
 * `retained` — UX-69's "their entries stay attributed" is true of a removed member and meaningless
 * for a withdrawn invitation, since an invitation never entered anything.
 */
export function AccessConfirmation() {
  const t = useTranslations(ACCESS_MESSAGES);
  const { confirming, dismiss, pendingRowKey } = useAccess();
  const { perform } = usePeople();
  if (!confirming) return null;

  const { kind, row } = confirming;

  return (
    <ConsequenceDialogue
      open
      title={t(`${kind}.title`)}
      object={row.email}
      consequence={t(`${kind}.consequence`)}
      retained={kind === CONFIRMATION.REMOVE ? t('remove.retained') : undefined}
      confirmLabel={t(`${kind}.confirm`)}
      cancelLabel={t(`${kind}.cancel`)}
      busy={pendingRowKey !== null}
      onCancel={dismiss}
      onConfirm={() =>
        perform({
          row,
          action: () =>
            kind === CONFIRMATION.REMOVE
              ? removeMemberAction({ membershipId: row.id })
              : revokeInvitationAction({ invitationId: row.id }),
          success: t(`${kind}.done`, { email: row.email }),
        })
      }
    />
  );
}
