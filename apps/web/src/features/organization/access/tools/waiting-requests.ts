import { RELATIONSHIP_STATE, type ClientAccessEntry, type MonitoringAccessEntry } from '@easyesg/contracts';
import { ROUTES, withQuery } from '@/lib/routes';
import { ACCESS_PANEL, panelQuery } from './access-panel';

/** Whose request waits: an advisory firm's, or a monitoring organization's. */
export const REQUESTER = { FIRM: 'firm', MONITOR: 'monitor' } as const;

export type Requester = (typeof REQUESTER)[keyof typeof REQUESTER];

/** One request waiting for the organization's answer, and the address its dialogue opens at. */
export interface WaitingRequest {
  readonly id: string;
  readonly requester: Requester;
  readonly name: string;
  readonly href: string;
}

/**
 * The requests waiting for an answer, a firm's before a monitoring organization's as the tabs stand (task 289). One
 * place says which entries wait, so the number on a tab and the names in *People*'s notice cannot differ.
 */
export const waitingRequests = (entries: {
  readonly firms: readonly ClientAccessEntry[];
  readonly monitors: readonly MonitoringAccessEntry[];
}): readonly WaitingRequest[] => [
  ...entries.firms
    .filter((entry) => entry.state === RELATIONSHIP_STATE.PENDING)
    .map((entry) => ({
      id: entry.id,
      requester: REQUESTER.FIRM,
      name: entry.firmName,
      href: withQuery(ROUTES.ORGANIZATION_ADVISORS, panelQuery(ACCESS_PANEL.REVIEW, entry.id)),
    })),
  ...entries.monitors
    .filter((entry) => entry.state === RELATIONSHIP_STATE.PENDING)
    .map((entry) => ({
      id: entry.id,
      requester: REQUESTER.MONITOR,
      name: entry.monitorName,
      href: withQuery(ROUTES.ORGANIZATION_MONITORING, panelQuery(ACCESS_PANEL.MONITOR_REVIEW, entry.id)),
    })),
];

/** How many of them are one side's — the number its tab carries. */
export const waitingFrom = (input: {
  readonly requests: readonly WaitingRequest[];
  readonly requester: Requester;
}): number => input.requests.filter((request) => request.requester === input.requester).length;
