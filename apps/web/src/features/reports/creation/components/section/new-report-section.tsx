import type { ReactNode } from 'react';
import { readReportCreation } from '@/server/data/reports';
import { TENANT_READ } from '@/server/data/tenant-read';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { creationChoice } from '../../tools/report-creation';
import { NewReportDecisions } from '../decisions/new-report-decisions';
import { NewReportHeading } from '../heading/new-report-heading';
import styles from '../shared/report-creation.module.css';
import { NewReportNotPermitted } from '../states/new-report-not-permitted';
import { NewReportUnreachable } from '../states/new-report-unreachable';

/**
 * Report creation's one region: the choices read off the address, the read, and which of §8.1's
 * arms applies (UC-18; task 32.3, cut out of the route by task 134).
 *
 * **The section reads; the parts render.** This file does what no part can — parse the address,
 * make the read and choose the arm — and `NewReportDecisions` takes the narrowed read. **The heading and its way back
 * stand over every arm**, since they name nothing the read answers (`NewReportHeading` says why).
 */
export async function NewReportSection({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { entityId, periodId } = creationChoice(await searchParams);
  const read = await readReportCreation(entityId);

  let body: ReactNode;
  if (read.status === TENANT_READ.FORBIDDEN) {
    // A choice not made is S-37's to answer, and this arm renders on every navigation (the gate says why).
    await redirectToChoiceIfOwed();
    body = <NewReportNotPermitted />;
  } else if (read.status === TENANT_READ.UNREACHABLE) {
    body = <NewReportUnreachable />;
  } else {
    body = <NewReportDecisions read={read} periodId={periodId} />;
  }

  return (
    <div className={styles.screen}>
      <NewReportHeading />
      {body}
    </div>
  );
}
