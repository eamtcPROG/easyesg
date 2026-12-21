import type { MonitoringAccessEntry, ReportOpening } from '@easyesg/contracts';
import { RecordCard } from '@easyesg/ui';
import { getFormatter, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import type { ListResult } from '@/lib/api-outcome';
import { ACCESS_TAB } from '../../../tools/access-tabs';
import { AccessBackBar } from '../../shared/access-back-bar';
import { RelationshipChip } from '../../shared/relationship-chip';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';
import { MonitorOpeners } from './monitor-openers';
import { MonitorOpenings } from './monitor-openings';
import { MonitorRecordAside } from './monitor-record-aside';
import { MonitorRequests } from './monitor-requests';

/**
 * A monitoring organization's running access (task 289): the reports it asked for, who there can open the ones named,
 * and who did — with its last day and the act that ends it beside them.
 */
export async function MonitorRecord({
  entry,
  openings,
  page,
  answer,
}: {
  readonly entry: MonitoringAccessEntry;
  readonly openings: ListResult<ReportOpening> | null;
  readonly page: number;
  /** What the last act on this page came to, above the card. */
  readonly answer: ReactNode;
}) {
  const [t, format] = await Promise.all([getTranslations(`${MONITOR_ACCESS_MESSAGES}.record`), getFormatter()]);
  const date = format.dateTime(entry.requestedAt, 'long');

  return (
    <RecordCard
      bar={<AccessBackBar tab={ACCESS_TAB.MONITORING} current={entry.monitorName} />}
      title={entry.monitorName}
      state={<RelationshipChip state={entry.state} />}
      summary={
        entry.requester === null
          ? t('summaryUnknown', { date })
          : t('summary', { person: entry.requester.displayName, date })
      }
      notice={answer}
      aside={<MonitorRecordAside entry={entry} />}
    >
      <MonitorRequests entry={entry} />
      <MonitorOpeners entry={entry} />
      <MonitorOpenings entry={entry} openings={openings} page={page} />
    </RecordCard>
  );
}
