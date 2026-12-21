import type { MonitoringAccessEntry, ReportOpening } from '@easyesg/contracts';
import { RecordSection } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import type { ListResult } from '@/lib/api-outcome';
import { OpeningsBody } from '../openings/openings-body';
import { OPENINGS_OF } from '../openings/report-openings';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';

/** Every time this organization's people opened a report named to them (FR-220 behaviour 3), newest first. */
export async function MonitorOpenings({
  entry,
  openings,
  page,
}: {
  readonly entry: MonitoringAccessEntry;
  readonly openings: ListResult<ReportOpening> | null;
  readonly page: number;
}) {
  const t = await getTranslations(`${MONITOR_ACCESS_MESSAGES}.record.openings`);
  return (
    <RecordSection
      id="monitor-openings"
      heading={t('heading')}
      description={t('description', { monitor: entry.monitorName })}
    >
      <OpeningsBody openings={openings} page={page} of={OPENINGS_OF.ONE_ORGANIZATION} />
    </RecordSection>
  );
}
