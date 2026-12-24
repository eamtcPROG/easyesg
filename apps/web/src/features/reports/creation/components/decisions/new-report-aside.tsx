import type { ReportingPeriod } from '@easyesg/contracts';
import { RecordAside, RecordAsideSection, VersionPinIndicator, VersionPins } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { REPORT_CREATION_MESSAGES } from '../shared/report-creation-messages';
import styles from '../shared/report-creation.module.css';

/**
 * S-39's side column: what the report will be, which is not the reader's to choose — the standard, shown as the one
 * option it is, and the versions it will be pinned to.
 *
 * **The pins are the deliverable, not decoration** (task 32.3): DR-4 is only checkable by a reader if the pin is on the
 * screen before the report is created. They are the chosen period's, what the report copies at creation (FR-66), so
 * until a period is chosen the section says that is when they will appear. **No standing is claimed**: nothing yet tells
 * a screen a version has been superseded.
 */
export function NewReportAside({ period }: { readonly period?: ReportingPeriod }) {
  const t = useTranslations(REPORT_CREATION_MESSAGES);

  return (
    <RecordAside>
      <RecordAsideSection id="report-standard" heading={t('standard.title')} note={t('standard.hint')}>
        <p className={styles.standard}>{t('standard.value')}</p>
      </RecordAsideSection>
      <RecordAsideSection id="report-pins" heading={t('pins.title')} note={t('pins.hint')}>
        {period === undefined ? (
          <p>{t('pins.waits')}</p>
        ) : (
          <VersionPins>
            <VersionPinIndicator label={t('pins.template')} version={period.templateVersion} />
            <VersionPinIndicator label={t('pins.taxonomy')} version={period.taxonomyVersion} />
          </VersionPins>
        )}
      </RecordAsideSection>
    </RecordAside>
  );
}
