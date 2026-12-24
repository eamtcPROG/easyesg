import { RELATIONSHIP_STATE } from '@easyesg/contracts';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { readActiveMembership } from '@/server/data/memberships';
import { readMonitoringAccess, readReportOpenings } from '@/server/data/monitoring-access';
import { TENANT_READ } from '@/server/data/tenant-read';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { NOTICE_REGION } from '../../../tools/access-state';
import { ACCESS_TAB, mayBeClient } from '../../../tools/access-tabs';
import { entryFor } from '../../../tools/advisor-access';
import { MONITORING_OPENINGS_PER_PAGE } from '../../../tools/monitoring-access';
import { readRecordPage } from '../../../tools/record-page';
import { AccessPolling } from '../../poll/access-polling';
import { AccessProvider } from '../../shared/access-context';
import { AccessNotice } from '../../shared/access-notice';
import { AccessRecordFrame } from '../../shared/access-record-frame';
import { AccessNotPermitted } from '../../states/access-not-permitted';
import { RecordNotRunning } from '../../states/record-not-running';
import { MonitorActs } from '../dialogs/monitor-acts';
import { MonitorRecord } from '../record/monitor-record';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';
import { MonitorAccessUnavailable } from '../states/monitor-access-unavailable';

/**
 * One monitoring organization's page (task 289; FR-219, FR-220, FR-222): running access read out of the list its tab
 * shows, then the openings that were its own — asked for by the organization the entry names, so the two reads follow
 * one another. The provider stands above every arm, the firm's page's reason.
 */
export async function MonitorRecordSection({
  relationshipId,
  searchParams,
}: {
  readonly relationshipId: string;
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!mayBeClient(await readActiveMembership())) notFound();
  const [read, params, t] = await Promise.all([
    readMonitoringAccess(),
    searchParams,
    getTranslations(MONITOR_ACCESS_MESSAGES),
  ]);

  if (read.status !== TENANT_READ.READY) {
    // A choice not made is S-37's to answer, and this arm renders on every navigation (the gate says why).
    if (read.status === TENANT_READ.FORBIDDEN) await redirectToChoiceIfOwed();
    return (
      <AccessRecordFrame>
        <AccessPolling readFailed={read.status === TENANT_READ.UNREACHABLE} />
        {read.status === TENANT_READ.FORBIDDEN ? (
          <AccessNotPermitted />
        ) : (
          <MonitorAccessUnavailable title={t('unavailable.region.title')} body={t('unavailable.region.body')} />
        )}
      </AccessRecordFrame>
    );
  }

  const entry = entryFor({ entries: read.entries, relationshipId, state: RELATIONSHIP_STATE.ACTIVE });
  const page = readRecordPage(params);
  const openings =
    entry === null
      ? null
      : await readReportOpenings({
          page,
          pageSize: MONITORING_OPENINGS_PER_PAGE,
          monitorOrganizationId: entry.monitorOrganizationId,
        });
  const answer = <AccessNotice region={NOTICE_REGION.MONITOR} />;

  return (
    <AccessProvider>
      <AccessRecordFrame>
        <AccessPolling readFailed={false} />
        {entry === null ? (
          <RecordNotRunning tab={ACCESS_TAB.MONITORING} answer={answer} />
        ) : (
          <>
            <MonitorRecord entry={entry} openings={openings} page={page} answer={answer} />
            <MonitorActs entry={entry} />
          </>
        )}
      </AccessRecordFrame>
    </AccessProvider>
  );
}
