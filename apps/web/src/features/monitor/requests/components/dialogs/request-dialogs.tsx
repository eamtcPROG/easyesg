'use client';

import type { ReportRequest } from '@easyesg/contracts';
import type { Notice } from '@/lib/notice';
import { REQUEST_PANEL, type AskableClient } from '../../tools/report-requests';
import { AskDialog } from './ask-dialog';
import { ChangeDialog } from './change-dialog';
import { RequestGone } from './request-gone';
import { useRequestPanel } from '../shared/use-request-panel';
import { WithdrawDialog } from './withdraw-dialog';

/**
 * Which of S-46's dialogues the address opens, and over what (task 247.2). A change or a withdrawal names its request by
 * id, read from **all** the requests rather than the page shown, so a filter never makes one *gone*. Each is keyed on its
 * subject, so a second opening starts from the request as it stands and with no earlier refusal.
 */
export function RequestDialogs({
  requests,
  clients,
  onDoneAction,
}: {
  readonly requests: readonly ReportRequest[];
  readonly clients: readonly AskableClient[];
  readonly onDoneAction: (notice: Notice) => void;
}) {
  const { panel, request: requestId } = useRequestPanel();
  if (panel === null) return null;
  if (panel === REQUEST_PANEL.ASK) {
    return clients.length === 0 ? null : <AskDialog key="ask" clients={clients} onDoneAction={onDoneAction} />;
  }
  const request = requests.find((candidate) => candidate.id === requestId);
  if (request === undefined) return <RequestGone panel={panel} />;
  return panel === REQUEST_PANEL.CHANGE ? (
    <ChangeDialog key={request.id} request={request} onDoneAction={onDoneAction} />
  ) : (
    <WithdrawDialog key={request.id} request={request} onDoneAction={onDoneAction} />
  );
}
