import 'server-only';
import type { ClientAccessEntry, MonitoringAccessEntry } from '@easyesg/contracts';
import { cache } from 'react';
import { isFirm, isMonitor, mayAdminister } from '@/lib/membership';
import { readClientAccess } from './advisor-access';
import { readActiveMembership } from './memberships';
import { readMonitoringAccess } from './monitoring-access';
import { TENANT_READ } from './tenant-read';

/** The firms and the monitoring organizations an organization has heard from, whatever each one's state. */
export interface AccessRequests {
  readonly firms: readonly ClientAccessEntry[];
  readonly monitors: readonly MonitoringAccessEntry[];
}

/**
 * Both sides of S-16 that ask, read together for what stands outside their own views (task 289): the numbers on the
 * tabs, and the notice over *People* that names what waits.
 *
 * **Asked only where there is an answer to give** — by an administrator of an organization that reports for itself. A
 * firm and a monitoring organization are nobody's client, and the api refuses anyone else.
 *
 * **A read that failed counts as nothing heard**: a tab with no number says less than one with a wrong number, and the
 * view itself says that its list could not be read.
 */
export const readAccessRequests = cache(async (): Promise<AccessRequests> => {
  const membership = await readActiveMembership();
  if (!mayAdminister(membership) || isFirm(membership) || isMonitor(membership)) return { firms: [], monitors: [] };

  const [firms, monitors] = await Promise.all([readClientAccess(), readMonitoringAccess()]);
  return {
    firms: firms.status === TENANT_READ.READY ? firms.entries : [],
    monitors: monitors.status === TENANT_READ.READY ? monitors.entries : [],
  };
});
