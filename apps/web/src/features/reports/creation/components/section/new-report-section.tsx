import { getTimeZone } from 'next-intl/server';
import type { ReactNode } from 'react';
import { todayIn } from '@/lib/legal-date';
import { yearOfDay } from '@/lib/period-fields';
import { mayAdminister } from '@/lib/membership';
import { readCompanyDetailOffers } from '@/server/data/company-detail-offers';
import { readActiveMembership } from '@/server/data/memberships';
import { readReportCreation } from '@/server/data/reports';
import { TENANT_READ } from '@/server/data/tenant-read';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { creationChoice } from '../../tools/report-creation';
import { NewReportForm } from '../decisions/new-report-form';
import { NewReportCard } from '../frame/new-report-card';
import styles from '../shared/report-creation.module.css';
import { NewReportNotPermitted } from '../states/new-report-not-permitted';
import { NewReportUnreachable } from '../states/new-report-unreachable';

/**
 * Report creation's one region: the choices read off the address, the reads, and which of §8.1's arms applies (UC-18;
 * tasks 32.3, 134, 312).
 *
 * **The section reads; the parts render.** It makes the reads a browser cannot — the companies with their periods, the
 * membership that says who may open a year, and Chișinău's year, which is never this reader's clock — and hands each on
 * whole.
 *
 * **What a company's details are chosen from is read only where they are asked** (task 314): of an administrator, and of a
 * company that lacks one. It waits for the first reads because they say both, and most openings of this screen need none.
 *
 * **The address is handed on as it was asked.** What of it holds depends on the years offered, which the form works out
 * at every change of company, so one function decides both (`honoured-choice.ts`).
 */
export async function NewReportSection({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [query, read, membership, timeZone] = await Promise.all([
    searchParams,
    readReportCreation(),
    readActiveMembership(),
    getTimeZone(),
  ]);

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
    const lacking = mayAdminister(membership) && read.entities.some(({ missing }) => missing.length > 0);
    body = (
      <NewReportForm
        entities={read.entities}
        periods={read.periods}
        membership={membership}
        currentYear={yearOfDay(todayIn(timeZone, new Date()))}
        asked={creationChoice(query)}
        offers={lacking ? await readCompanyDetailOffers() : null}
      />
    );
  }

  return (
    <div className={styles.screen} data-sunken-ground>
      {body}
    </div>
  );
}
