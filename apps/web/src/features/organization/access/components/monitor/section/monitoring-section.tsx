import { ListCard, ListCardMessage } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { readActiveMembership } from '@/server/data/memberships';
import { readMonitoringAccess, readReportOpenings } from '@/server/data/monitoring-access';
import { TENANT_READ } from '@/server/data/tenant-read';
import { BesideAside } from '@/shared/beside-aside';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { NOTICE_REGION } from '../../../tools/access-state';
import { mayBeClient } from '../../../tools/access-tabs';
import { MONITORING_OPENINGS_PER_PAGE } from '../../../tools/monitoring-access';
import { readRecordPage } from '../../../tools/record-page';
import { AccessPolling } from '../../poll/access-polling';
import { AccessProvider } from '../../shared/access-context';
import { AccessNotice } from '../../shared/access-notice';
import { AccessNotPermitted } from '../../states/access-not-permitted';
import { MonitoringAside } from '../aside/monitoring-aside';
import { MonitorDialogs } from '../dialogs/monitor-dialogs';
import { MonitorTable } from '../list/monitor-table';
import { EveryOpening } from '../openings/every-opening';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';
import { MonitorAccessUnavailable } from '../states/monitor-access-unavailable';
import { NoMonitorAccess } from '../states/no-monitor-access';

/**
 * S-16's *Monitoring* (tasks 246.2, 289; FR-218 … FR-220; `architecture.md` §12.5.6's task-246 row (3)) — every
 * monitoring organization that asked to follow the organization's reporting or may, and beneath them the whole record of
 * who opened a report, a page at a time.
 *
 * **The entries and the record are read in parallel and fail apart**: either one's failure is its own partial state. The
 * two arms *Advisors* opens with — *not found* where the organization is nobody's client, and whose page this is — are
 * this view's for the same reasons.
 */
export async function MonitoringSection({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [membership, params, t] = await Promise.all([
    readActiveMembership(),
    searchParams,
    getTranslations(MONITOR_ACCESS_MESSAGES),
  ]);
  if (!mayBeClient(membership)) notFound();

  const page = readRecordPage(params);
  const [read, openings] = await Promise.all([
    readMonitoringAccess(),
    readReportOpenings({ page, pageSize: MONITORING_OPENINGS_PER_PAGE }),
  ]);

  if (read.status === TENANT_READ.FORBIDDEN) {
    // A choice not made is S-37's to answer, and this arm renders on every navigation (the gate says why).
    await redirectToChoiceIfOwed();
    return (
      <>
        <AccessPolling readFailed={false} />
        <AccessNotPermitted />
      </>
    );
  }

  const entries = read.status === TENANT_READ.READY ? read.entries : null;
  const firstUse = entries !== null && entries.length === 0;

  return (
    <AccessProvider>
      <AccessPolling readFailed={entries === null} />
      <AccessNotice region={NOTICE_REGION.MONITOR} />
      <BesideAside aside={<MonitoringAside />}>
        <ListCard>
          {entries === null || firstUse ? (
            <ListCardMessage>
              {firstUse ? (
                <NoMonitorAccess />
              ) : (
                <MonitorAccessUnavailable title={t('unavailable.region.title')} body={t('unavailable.region.body')} />
              )}
            </ListCardMessage>
          ) : (
            <MonitorTable entries={entries} />
          )}
        </ListCard>
        <EveryOpening openings={openings} page={page} />
      </BesideAside>
      <MonitorDialogs entries={entries ?? []} />
    </AccessProvider>
  );
}
