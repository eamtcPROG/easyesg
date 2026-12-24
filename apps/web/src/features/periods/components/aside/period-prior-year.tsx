'use client';

import type { ReportingPeriod } from '@easyesg/contracts';
import { RecordAsideSection } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { PERIODS_MESSAGES } from '../shared/periods-messages';

/**
 * FR-45's link to the year before, which is where a report's comparatives come from — or that this is the entity's first
 * period, which is a fact worth saying: a reader who expects last year's figures learns here why there are none.
 */
export function PeriodPriorYear({ period }: { readonly period: ReportingPeriod }) {
  const t = useTranslations(`${PERIODS_MESSAGES}.record.prior`);

  return (
    <RecordAsideSection id="period-prior-year" heading={t('title')}>
      <p>{period.priorPeriodId === null ? t('none') : t('linked')}</p>
    </RecordAsideSection>
  );
}
