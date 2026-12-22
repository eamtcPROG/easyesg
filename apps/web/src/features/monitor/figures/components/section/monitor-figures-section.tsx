import type { ReactNode } from 'react';
import { readCombinedFigures } from '@/server/data/monitor';
import { TENANT_READ } from '@/server/data/tenant-read';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { figuresApiQuery, readFiguresView } from '../../tools/combined-figures';
import { MonitorFiguresHeading } from '../heading/monitor-figures-heading';
import styles from '../shared/monitor-figures.module.css';
import { MonitorFiguresNotMonitor } from '../states/monitor-figures-not-monitor';
import { MonitorFiguresUnreachable } from '../states/monitor-figures-unreachable';
import { MonitorFiguresViews } from '../views/monitor-figures-views';

/**
 * S-48's one region (task 250.2; FR-224; UC-229, UC-232; `design_spec.md` S-48): the read, and which of §8.1's arms
 * applies. **The view is read before the figures**, since the year, the columns, the source and the search are the
 * read's own query. Every member reads it, an officer cut to their clients by the api; its one refusal is an
 * organization that is no monitor (403), S-46's.
 */
export async function MonitorFiguresSection({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const view = readFiguresView(await searchParams);
  const read = await readCombinedFigures(figuresApiQuery(view));

  let body: ReactNode;
  if (read.status === TENANT_READ.FORBIDDEN) {
    await redirectToChoiceIfOwed();
    body = <MonitorFiguresNotMonitor />;
  } else if (read.status === TENANT_READ.UNREACHABLE) {
    body = <MonitorFiguresUnreachable />;
  } else {
    body = <MonitorFiguresViews figures={read.figures} view={view} />;
  }

  return (
    <div className={styles.screen}>
      <MonitorFiguresHeading />
      {body}
    </div>
  );
}
