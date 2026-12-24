import type { ReportOpening } from '@easyesg/contracts';
import { getTranslations } from 'next-intl/server';
import type { ListResult } from '@/lib/api-outcome';
import { MONITORING_OPENINGS_PER_PAGE } from '../../../tools/monitoring-access';
import styles from '../../styles/access.module.css';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';
import { MonitorAccessUnavailable } from '../states/monitor-access-unavailable';
import { OpeningsPager } from './openings-pager';
import { ReportOpenings, type OpeningsOf } from './report-openings';

/**
 * What a record of openings came to — a page of it and its pager, that nobody has opened anything, or that it could not
 * be read, which is its own failure and leaves the rest of the view standing (task 246.2). The section around it words
 * the heading, since whose openings they are is its to say.
 */
export async function OpeningsBody({
  openings,
  page,
  of,
}: {
  readonly openings: ListResult<ReportOpening> | null;
  readonly page: number;
  readonly of: OpeningsOf;
}) {
  const t = await getTranslations(MONITOR_ACCESS_MESSAGES);

  if (openings === null) {
    return (
      <MonitorAccessUnavailable title={t('unavailable.openings.title')} body={t('unavailable.openings.body')} />
    );
  }
  if (openings.items.length === 0) return <p className={styles.note}>{t('openings.none')}</p>;

  return (
    <>
      <ReportOpenings openings={openings.items} of={of} />
      {openings.total > MONITORING_OPENINGS_PER_PAGE ? <OpeningsPager page={page} total={openings.total} /> : null}
    </>
  );
}
