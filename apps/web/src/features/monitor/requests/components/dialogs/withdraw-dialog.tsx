'use client';

import type { ReportRequest } from '@easyesg/contracts';
import { Callout, ConsequenceDialogue } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import type { Notice } from '@/lib/notice';
import { withdrawReportRequestAction } from '../../actions/actions';
import { REQUEST_PANEL } from '../../tools/report-requests';
import { MONITOR_REQUESTS_MESSAGES } from '../shared/monitor-requests-messages';
import { useRequestAct } from './use-request-act';
import { useRequestPanel } from '../shared/use-request-panel';

/**
 * UC-226's other act — a request withdrawn (task 247.2; FR-221) behind its consequence dialogue (UX-70): the company is
 * no longer asked, and **a report it named stops being shared in the same act** (`architecture.md` §12.5.6's task-247
 * row (a)). The year may be asked again. A refusal stays in the dialogue with the api's words.
 */
export function WithdrawDialog({
  request,
  onDoneAction,
}: {
  readonly request: ReportRequest;
  readonly onDoneAction: (notice: Notice) => void;
}) {
  const t = useTranslations(`${MONITOR_REQUESTS_MESSAGES}.withdraw`);
  const { panel, closePanel } = useRequestPanel();
  const { pending, failure, act } = useRequestAct(onDoneAction);
  const client = request.clientName;
  const year = String(request.fiscalYear);

  return (
    <ConsequenceDialogue
      open={panel === REQUEST_PANEL.WITHDRAW}
      title={t('title')}
      object={t('object', { client, year })}
      consequence={t(request.namedAt === null ? 'consequence' : 'consequenceNamed', { client })}
      retained={t('retained')}
      confirmLabel={t('confirm')}
      cancelLabel={t('cancel')}
      busy={pending}
      failure={
        failure === null ? undefined : (
          <Callout intent={failure.intent} title={failure.title} action={failure.action}>
            {failure.body}
          </Callout>
        )
      }
      onCancel={closePanel}
      onConfirm={() =>
        act({
          action: () => withdrawReportRequestAction({ requestId: request.id }),
          done: { title: t('done', { client, year }), body: t('doneBody') },
        })
      }
    />
  );
}
