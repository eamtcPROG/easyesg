import { getLocale } from 'next-intl/server';
import type { ReactNode } from 'react';
import { readsThroughMonitor } from '@/lib/membership';
import { reportOpeningRoute } from '@/lib/routes';
import { readActiveMembership } from '@/server/data/memberships';
import { readReportList } from '@/server/data/reports';
import { TENANT_READ } from '@/server/data/tenant-read';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { redirect } from '@/i18n/navigation';
import { applyReportView, readReportView, reportFilterOptions } from '../../tools/reports';
import { ReportDeletedNotice } from '../arrival/report-deleted-notice';
import { ReportsHeading } from '../heading/reports-heading';
import { ReportsList } from '../list/reports-list';
import styles from '../shared/reports.module.css';
import { ReportsNotPermitted } from '../states/reports-not-permitted';
import { ReportsUnreachable } from '../states/reports-unreachable';

/**
 * S-06's one region: the reads, and which of §8.1's arms applies (UC-17; task 32.2.2, cut out of the route by task 134's
 * parent-close review).
 *
 * **The section reads; the parts render.** The query string is in hand, the list is an API round
 * trip and the membership is React-`cache()`d and already read by the global tier, so all run
 * together (`async-parallel`). **It DOES read the caller's role**, which is where this screen
 * differs from S-13 and S-15: FR-25 states *"a view-only member sees the same entries and no edit
 * affordances"* as an acceptance criterion, so the membership is handed to the list whole and each part that offers
 * something asks `lib/membership.ts` for itself — the filter row's *new report* whether it may write, a row's ⋯ whether
 * it may delete or download. The entries are unchanged for a viewer; only the writes disappear. **The filter's options
 * come from the rows, not a second read**: a filter offering an entity with no report would answer *nothing
 * matches* for a value the reader was invited to choose.
 */
export async function ReportsSection({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [query, read, membership, locale] = await Promise.all([
    searchParams,
    readReportList(),
    readActiveMembership(),
    getLocale(),
  ]);
  // A monitor's officer whose client names one report opens it directly (task 248.2; §12.5.6's task-248 row (4)): the
  // list is the api's, cut to the reports in scope, so one row is the whole of what the entry reads — at its step, so the
  // officer's way in is this redirect and the step, never a second redirect between them (task 275.4).
  if (read.status === TENANT_READ.READY && readsThroughMonitor(membership) && read.rows.length === 1) {
    const [only] = read.rows;
    redirect({ href: reportOpeningRoute({ reportId: only.id, module: only.resumeModule }), locale });
  }

  let body: ReactNode;
  if (read.status === TENANT_READ.FORBIDDEN) {
    // A choice not made is S-37's to answer, and this arm renders on every navigation (the gate says why).
    await redirectToChoiceIfOwed();
    body = <ReportsNotPermitted />;
  } else if (read.status === TENANT_READ.UNREACHABLE) {
    body = <ReportsUnreachable />;
  } else {
    const view = readReportView(query);
    body = (
      <ReportsList
        page={applyReportView({ rows: read.rows, view })}
        view={view}
        options={reportFilterOptions(read.rows)}
        membership={membership}
      />
    );
  }

  return (
    <div className={styles.screen} data-sunken-ground>
      <ReportsHeading />
      <ReportDeletedNotice query={query} />
      {body}
    </div>
  );
}
