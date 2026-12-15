import type { ReactNode } from 'react';
import { readProgressBoard } from '@/server/data/monitor';
import { TENANT_READ } from '@/server/data/tenant-read';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { readProgressView } from '../../tools/progress-board';
import { MonitorProgressHeading } from '../heading/monitor-progress-heading';
import { MonitorProgressList } from '../list/monitor-progress-list';
import styles from '../shared/monitor-progress.module.css';
import { MonitorProgressNotMonitor } from '../states/monitor-progress-not-monitor';
import { MonitorProgressUnreachable } from '../states/monitor-progress-unreachable';

/**
 * S-47's one region (task 250.1; FR-223; UC-228, UC-232; `design_spec.md` S-47): the read, and which of §8.1's arms
 * applies. **Every member reads it** — the Administrator every client, an officer their assigned clients, the api
 * cutting the rows and the counts alike (`architecture.md` §12.5.6's task-250 row (2)) — so no role is read here, the
 * reminder included (task 251.2; OQ-17): an officer reminds the clients the board already cuts to.
 * **Its one refusal is an organization that is no monitor** (403), S-46's.
 */
export async function MonitorProgressSection({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [query, read] = await Promise.all([searchParams, readProgressBoard()]);

  let body: ReactNode;
  if (read.status === TENANT_READ.FORBIDDEN) {
    await redirectToChoiceIfOwed();
    body = <MonitorProgressNotMonitor />;
  } else if (read.status === TENANT_READ.UNREACHABLE) {
    body = <MonitorProgressUnreachable />;
  } else {
    body = <MonitorProgressList board={read.board} view={readProgressView(query)} />;
  }

  return (
    <div className={styles.screen}>
      <MonitorProgressHeading />
      {body}
    </div>
  );
}
