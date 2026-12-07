'use client';

import { ConsequenceDialogue } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { unnameReportAction } from '../../../actions/actions';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { NOTICE_REGION } from '../../../tools/access-state';
import type { NamingSubject } from '../../../tools/monitoring-access';
import { useAccess } from '../../shared/access-context';
import { useRelationshipAct } from '../../shared/use-relationship-act';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';

/**
 * UC-227's other half — the report named in answer no longer shared (task 247.2; FR-222): the organization stops
 * following it, and the request stays open for another report to be named. A refusal is reported at the region's head,
 * since this dialogue holds no form.
 */
export function MonitorUnnameConfirmation({ subject }: { readonly subject: NamingSubject }) {
  const t = useTranslations(`${MONITOR_ACCESS_MESSAGES}.unname`);
  const tDone = useTranslations(`${MONITOR_ACCESS_MESSAGES}.done`);
  const { panel, closePanel } = useAccess();
  const { pending, act } = useRelationshipAct({ head: NOTICE_REGION.MONITOR, refusedIn: NOTICE_REGION.MONITOR });
  const { monitorName: monitor, request } = subject;
  const named = request.namedReport;

  return (
    <ConsequenceDialogue
      open={panel === ACCESS_PANEL.MONITOR_UNNAME}
      title={t('title')}
      object={named === null ? monitor : t('object', { entity: named.entityName, year: String(named.fiscalYear) })}
      consequence={t('consequence', { monitor })}
      retained={t('retained')}
      confirmLabel={t('confirm')}
      cancelLabel={t('cancel')}
      busy={pending}
      onCancel={closePanel}
      onConfirm={() =>
        act({
          action: () => unnameReportAction({ requestId: request.id }),
          done: { title: tDone('unnamed', { monitor }), body: tDone('unnamedBody') },
        })
      }
    />
  );
}
