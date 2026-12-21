import type { ReportOpening } from '@easyesg/contracts';
import { RecordSection } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import type { ListResult } from '@/lib/api-outcome';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';
import { OpeningsBody } from './openings-body';
import { OPENINGS_OF } from './report-openings';

/**
 * The whole record of who opened a report, at the foot of *Monitoring* (project owner, 21 Dec 2026, task 289; FR-220
 * AC-3) — every organization's, those whose access has ended since included, which have no page of their own to say it
 * on. Drawn once something has been opened, or where that could not be read.
 */
export async function EveryOpening({
  openings,
  page,
}: {
  readonly openings: ListResult<ReportOpening> | null;
  readonly page: number;
}) {
  if (openings !== null && openings.total === 0) return null;
  const t = await getTranslations(`${MONITOR_ACCESS_MESSAGES}.openings`);

  return (
    <RecordSection id="report-openings" heading={t('heading')} description={t('description')}>
      <OpeningsBody openings={openings} page={page} of={OPENINGS_OF.EVERY_ORGANIZATION} />
    </RecordSection>
  );
}
