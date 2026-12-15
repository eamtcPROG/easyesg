import type { ReactNode } from 'react';
import { readReportRequests } from '@/server/data/monitor';
import { TENANT_READ } from '@/server/data/tenant-read';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { askableClients, readRequestsView } from '../../tools/report-requests';
import { MonitorRequestsHeading } from '../heading/monitor-requests-heading';
import { MonitorRequestsList } from '../list/monitor-requests-list';
import styles from '../shared/monitor-requests.module.css';
import { MonitorRequestsNotMonitor } from '../states/monitor-requests-not-monitor';
import { MonitorRequestsUnreachable } from '../states/monitor-requests-unreachable';

/**
 * S-46's one region (task 247.2; FR-221; UC-225, UC-226; `design_spec.md` S-46): the read, and which of §8.1's arms
 * applies. **Every member acts** — the Administrator on every client, an officer on their assigned clients, the api
 * cutting both the list and the clients an ask may name (`architecture.md` §12.5.6's task-247 row (d)) — so no role is
 * read here. **Its one refusal is an organization that is no monitor** (403), S-44's.
 *
 * **The reads run together** (`async-parallel`): the query string, and the requests with the clients.
 */
export async function MonitorRequestsSection({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [query, read] = await Promise.all([searchParams, readReportRequests()]);

  let body: ReactNode;
  if (read.status === TENANT_READ.FORBIDDEN) {
    await redirectToChoiceIfOwed();
    body = <MonitorRequestsNotMonitor />;
  } else if (read.status === TENANT_READ.UNREACHABLE) {
    body = <MonitorRequestsUnreachable />;
  } else {
    body = (
      <MonitorRequestsList requests={read.requests} clients={askableClients(read.clients)} view={readRequestsView(query)} />
    );
  }

  return (
    <div className={styles.screen}>
      <MonitorRequestsHeading />
      {body}
    </div>
  );
}
