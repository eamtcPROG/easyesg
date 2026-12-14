import { Callout, CALLOUT_INTENT, TextLink } from '@easyesg/ui';
import { getLocale, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { mayAdminister, mayReadReportRecord, mayWrite, readsThroughMonitor } from '@/lib/membership';
import { readActiveMembership } from '@/server/data/memberships';
import { readReportList } from '@/server/data/reports';
import { TENANT_READ } from '@/server/data/tenant-read';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { Link, redirect } from '@/i18n/navigation';
import { ROUTES, reportOpeningRoute } from '@/lib/routes';
import { applyReportView, readReportView, reportFilterOptions } from '../tools/reports';
import { ReportDeletedNotice } from './report-deleted-notice';
import { ReportsList } from './reports-list';
import { REPORTS_MESSAGES } from './reports-messages';
import styles from './reports.module.css';

/**
 * S-06's one region: the reads, the heading, and which of §8.1's arms applies (UC-17; task 32.2.2,
 * cut out of the route by task 134's parent-close review). **The heading carries no action** since
 * *new report* moved to the filter row (project owner, 30 Sep 2026), so it is the title group alone,
 * the one `loading.tsx` draws. It has no trail and no arrow either: S-06 is a section's own address,
 * with nothing a level above it but the workspace tier, as S-13's Index is.
 *
 * **The section reads; the parts render.** The query string is in hand, the list is an API round
 * trip and the membership is React-`cache()`d and already read by the global tier, so all run
 * together (`async-parallel`). **It DOES read the caller's role**, which is where this screen
 * differs from S-13 and S-15: FR-25 states *"a view-only member sees the same entries and no edit
 * affordances"* as an acceptance criterion, so `mayWrite` — the one predicate S-05 and this screen
 * share — decides the list's write affordances, the filter row's *new report* among them. The
 * entries are unchanged for a viewer; only the writes disappear. **The filter's options come from
 * the rows, not a second read**: a filter offering an entity with no report would answer *nothing
 * matches* for a value the reader was invited to choose.
 */
export async function ReportsSection({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [query, read, membership, t, locale] = await Promise.all([
    searchParams,
    readReportList(),
    readActiveMembership(),
    getTranslations(REPORTS_MESSAGES),
    getLocale(),
  ]);
  // A monitor's officer whose client names one report opens it directly (task 248.2; §12.5.6's task-248 row (4)): the
  // list is the api's, cut to the reports in scope, so one row is the whole of what the entry reads — at its step, so the
  // officer's way in is this redirect and the step, never a second redirect between them (task 275.4).
  if (read.status === TENANT_READ.READY && readsThroughMonitor(membership) && read.rows.length === 1) {
    const [only] = read.rows;
    redirect({ href: reportOpeningRoute({ reportId: only.id, module: only.resumeModule }), locale });
  }
  const canCreate = mayWrite(membership);
  const canDelete = mayAdminister(membership);
  // An editor's or the administrator's, as a re-download is (182/22), and a monitor's officer's since task 248.2.
  const canDownload = mayReadReportRecord(membership);

  let body: ReactNode;
  if (read.status === TENANT_READ.FORBIDDEN) {
    // A choice not made is S-37's to answer, and this arm renders on every navigation (the gate says why).
    await redirectToChoiceIfOwed();
    body = (
      <Callout
        intent={CALLOUT_INTENT.WARNING}
        title={t('error.permission.title')}
        action={
          <TextLink asChild>
            <Link href={ROUTES.HOME}>{t('error.permission.action')}</Link>
          </TextLink>
        }
      >
        {t('error.permission.body')}
      </Callout>
    );
  } else if (read.status === TENANT_READ.UNREACHABLE) {
    body = (
      <Callout
        intent={CALLOUT_INTENT.ERROR}
        title={t('error.unreachable.title')}
        // The body already says to reload, which is this screen's whole remedy.
        action={null}
      >
        {t('error.unreachable.body')}
      </Callout>
    );
  } else {
    const view = readReportView(query);
    const page = applyReportView({ rows: read.rows, view });
    body = (
      <ReportsList
        page={page}
        view={view}
        options={reportFilterOptions(read.rows)}
        canCreate={canCreate}
        canDelete={canDelete}
        canDownload={canDownload}
      />
    );
  }

  return (
    <div className={styles.screen}>
      <hgroup>
        <h1 className={`t-heading-1 ${styles.title}`}>{t('title')}</h1>
        <p className={`t-body ${styles.lede}`}>{t('lede')}</p>
      </hgroup>
      <ReportDeletedNotice query={query} />
      {body}
    </div>
  );
}
