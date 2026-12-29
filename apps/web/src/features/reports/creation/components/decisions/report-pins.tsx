import type { PeriodVersions } from '@easyesg/contracts';
import { VersionPinIndicator, VersionPins } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { usePeriodVersions } from '@/client/period-versions/use-period-versions';
import type { YearPeriod } from '../../tools/offered-years';
import { startToAskAbout } from '../../tools/start-to-ask-about';
import { REPORT_CREATION_MESSAGES } from '../shared/report-creation-messages';
import { ReportPinsReading } from './report-pins-reading';

/**
 * The template and taxonomy versions the report will be pinned to — or, in their place, what they wait on.
 *
 * **They follow the first day of the year chosen** (FR-66): an open year states the pair it was opened with, and a year
 * not open yet is asked about by the day it would start, so a changed date is a changed answer. **A reading, never a
 * promise** — the api decides again when it opens the year — so where they cannot be read the screen says so and the
 * report can be created all the same.
 *
 * **The question is asked here and not in the form**, so a date being typed draws this again and nothing beside it.
 */
export function ReportPins({
  open,
  start,
}: {
  /** The period holding the year chosen, where one does. */
  readonly open?: YearPeriod;
  /** The first day the year would start on, as typed; `null` until a year is chosen. */
  readonly start: string | null;
}) {
  const t = useTranslations(`${REPORT_CREATION_MESSAGES}.pins`);
  const asked = usePeriodVersions(open === undefined ? startToAskAbout(start ?? '') : null);
  const versions: PeriodVersions | null = open ?? asked.versions;

  if (open === undefined && start === null) return <p>{t('waits')}</p>;
  if (versions === null) return asked.failed ? <p>{t('unavailable')}</p> : <ReportPinsReading />;

  return (
    <VersionPins>
      <VersionPinIndicator label={t('template')} version={versions.templateVersion} />
      <VersionPinIndicator label={t('taxonomy')} version={versions.taxonomyVersion} />
    </VersionPins>
  );
}
