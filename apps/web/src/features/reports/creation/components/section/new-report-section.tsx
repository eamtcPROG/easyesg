import { readReportCreation } from '@/server/data/reports';
import { TENANT_READ } from '@/server/data/tenant-read';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import type { ReactNode } from 'react';
import { creationChoice } from '../../tools/report-creation';
import { NewReportForm } from '../decisions/new-report-form';
import { NewReportCard } from '../frame/new-report-card';
import styles from '../shared/report-creation.module.css';
import { NewReportNotPermitted } from '../states/new-report-not-permitted';
import { NewReportUnreachable } from '../states/new-report-unreachable';

/**
 * Report creation's one region: the choices read off the address, the read, and which of §8.1's
 * arms applies (UC-18; task 32.3, cut out of the route by task 134).
 *
 * **The section reads; the parts render.** This file does what no part can — parse the address,
 * make the read and choose the arm — and the form takes what was read.
 *
 * **The choices are handed on as the read honoured them.** An archived entity, or one that is not this organization's,
 * reads as no choice made (`creationEntities`); and the period is re-found among those the read answered rather than
 * trusted, since an id that names nothing — a stale link, a period that gained a report since — must not reach the
 * write.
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
    body = (
      <NewReportCard>
        <NewReportNotPermitted />
      </NewReportCard>
    );
  } else if (read.status === TENANT_READ.UNREACHABLE) {
    body = (
      <NewReportCard>
        <NewReportUnreachable />
      </NewReportCard>
    );
  } else {
    const period = read.periods.find((candidate) => candidate.id === periodId);
    body = (
      <NewReportForm
        entities={read.entities}
        periods={read.periods}
        chosen={{ entityId: read.entityId, periodId: period?.id }}
      />
    );
  }

  return (
    <div className={styles.screen} data-sunken-ground>
      {body}
    </div>
  );
}
