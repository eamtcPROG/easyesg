import type { ReactNode } from 'react';
import { applyRosterView, readRosterView } from '@/lib/relationship-roster';
import { readActiveMembership } from '@/server/data/memberships';
import { readMonitorRoster } from '@/server/data/monitor';
import { TENANT_READ } from '@/server/data/tenant-read';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { monitorRosterRows } from '../../tools/monitor-roster';
import { MonitorRosterHeading } from '../heading/monitor-roster-heading';
import { MonitorRosterList } from '../list/monitor-roster-list';
import styles from '../shared/monitor-roster.module.css';
import { MonitorRosterNotMonitor } from '../states/monitor-roster-not-monitor';
import { MonitorRosterUnreachable } from '../states/monitor-roster-unreachable';

/**
 * S-44's one region (task 245.3; UC-219, UC-220; `design_spec.md` S-44): the reads, and which of §8.1's arms applies.
 * **The roster is every member's** (`architecture.md` §12.5.6's task-245 row (12)) — the Administrator's whole, an
 * officer's limited to the clients assigned to them, the api deciding which. **The membership is handed on whole**
 * (task 269): the heading's lede, *add a client* and the ending each ask of it what they need.
 *
 * **Its one refusal is an organization that is no monitor** (403), which a company's or a firm's member meets by typing
 * the address; a reader owing the choice of an organization is sent to S-37 first, as every permission arm does.
 *
 * **The reads run together** (`async-parallel`): the query string, the roster and the membership.
 */
export async function MonitorRosterSection({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [query, read, membership] = await Promise.all([searchParams, readMonitorRoster(), readActiveMembership()]);

  let body: ReactNode;
  if (read.status === TENANT_READ.FORBIDDEN) {
    await redirectToChoiceIfOwed();
    body = <MonitorRosterNotMonitor />;
  } else if (read.status === TENANT_READ.UNREACHABLE) {
    body = <MonitorRosterUnreachable />;
  } else {
    const view = readRosterView(query);
    body = (
      <MonitorRosterList
        page={applyRosterView({ entries: monitorRosterRows({ entries: read.clients, membership }), view })}
        view={view}
        membership={membership}
      />
    );
  }

  return (
    <div className={styles.screen}>
      <MonitorRosterHeading membership={membership} />
      {body}
    </div>
  );
}
