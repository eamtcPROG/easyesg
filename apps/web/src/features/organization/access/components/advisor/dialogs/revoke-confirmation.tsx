'use client';

import type { ClientAccessEntry } from '@easyesg/contracts';
import { ConsequenceDialogue } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { revokeAdvisorAccessAction } from '../../../actions/actions';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { NOTICE_REGION } from '../../../tools/access-state';
import { useAccess } from '../../shared/access-context';
import { ADVISOR_ACCESS_MESSAGES } from '../shared/advisor-access-messages';
import { useRelationshipAct } from '../../shared/use-relationship-act';

/**
 * UC-203 — a grant revoked (task 119.3; FR-197): the firm named, what follows — refused from its next request, its
 * people stopped at their next action and told why — and what stays: everything it entered, under the names of the
 * people who entered it (UX-69). A refusal is reported at the region's head, since this dialogue holds no form.
 */
export function RevokeConfirmation({ entry }: { readonly entry: ClientAccessEntry }) {
  const t = useTranslations(ADVISOR_ACCESS_MESSAGES);
  const { panel, closePanel } = useAccess();
  const { pending, act } = useRelationshipAct({ head: NOTICE_REGION.ADVISOR, refusedIn: NOTICE_REGION.ADVISOR });

  return (
    <ConsequenceDialogue
      open={panel === ACCESS_PANEL.REVOKE}
      title={t('revoke.title')}
      object={entry.firmName}
      consequence={t('revoke.consequence')}
      retained={t('revoke.retained')}
      confirmLabel={t('revoke.confirm')}
      cancelLabel={t('revoke.cancel')}
      busy={pending}
      onCancel={closePanel}
      onConfirm={() =>
        act({
          action: () => revokeAdvisorAccessAction({ relationshipId: entry.id }),
          done: { title: t('done.revoked', { firm: entry.firmName }), body: t('done.revokedBody') },
        })
      }
    />
  );
}
