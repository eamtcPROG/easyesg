'use client';

import type { MonitoringAccessEntry } from '@easyesg/contracts';
import { ConsequenceDialogue } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { revokeMonitoringAccessAction } from '../../../actions/actions';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { NOTICE_REGION } from '../../../tools/access-state';
import { useAccess } from '../../shared/access-context';
import { useRelationshipAct } from '../../shared/use-relationship-act';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';

/**
 * UC-223 — a monitoring organization's access revoked (task 246.2; FR-219): the organization named, what follows —
 * refused from its next request, its officers stopped at their next action — and what stays: the record of who opened
 * the report. A refusal is reported at the region's head, since this dialogue holds no form.
 */
export function MonitorRevokeConfirmation({ entry }: { readonly entry: MonitoringAccessEntry }) {
  const t = useTranslations(MONITOR_ACCESS_MESSAGES);
  const { panel, closePanel } = useAccess();
  const { pending, act } = useRelationshipAct({ head: NOTICE_REGION.MONITOR, refusedIn: NOTICE_REGION.MONITOR });

  return (
    <ConsequenceDialogue
      open={panel === ACCESS_PANEL.MONITOR_REVOKE}
      title={t('revoke.title')}
      object={entry.monitorName}
      consequence={t('revoke.consequence')}
      retained={t('revoke.retained')}
      confirmLabel={t('revoke.confirm')}
      cancelLabel={t('revoke.cancel')}
      busy={pending}
      onCancel={closePanel}
      onConfirm={() =>
        act({
          action: () => revokeMonitoringAccessAction({ relationshipId: entry.id }),
          done: { title: t('done.revoked', { monitor: entry.monitorName }), body: t('done.revokedBody') },
        })
      }
    />
  );
}
