'use client';

import type { ReportingPeriod } from '@easyesg/contracts';
import { RecordAsideSection, VersionPinIndicator, VersionPins } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { PERIODS_MESSAGES } from '../shared/periods-messages';

/**
 * DR-4 made visible: the two versions the period fixed when it opened, since a pin is only checkable by a reader if it
 * is on the screen (task 32.3). Two facts rather than one, because FR-69 migrates them independently. **Never drawn for a
 * period not yet opened**: nothing is pinned until it exists, and today's registration would be a guess.
 */
export function PeriodVersions({ period }: { readonly period: ReportingPeriod }) {
  const t = useTranslations(`${PERIODS_MESSAGES}.pins`);

  return (
    <RecordAsideSection id="period-versions" heading={t('title')} note={t('help')}>
      <VersionPins>
        <VersionPinIndicator label={t('taxonomy')} version={period.taxonomyVersion} />
        <VersionPinIndicator label={t('template')} version={period.templateVersion} />
      </VersionPins>
    </RecordAsideSection>
  );
}
