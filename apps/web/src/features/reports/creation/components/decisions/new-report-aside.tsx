import { RecordAside, RecordAsideSection } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import type { YearPeriod } from '../../tools/offered-years';
import { REPORT_CREATION_MESSAGES } from '../shared/report-creation-messages';
import styles from '../shared/report-creation.module.css';
import { ReportPins } from './report-pins';

/**
 * S-39's side column: what the report will be, which is not the reader's to choose — the standard, shown as the one
 * option it is, and the versions it will be pinned to.
 *
 * **The pins are the deliverable, not decoration** (task 32.3): DR-4 is only checkable by a reader if the pin is on the
 * screen before the report is created. **No standing is claimed**: nothing yet tells a screen a version has been
 * superseded.
 */
export function NewReportAside({ open, start }: { readonly open?: YearPeriod; readonly start: string | null }) {
  const t = useTranslations(REPORT_CREATION_MESSAGES);

  return (
    <RecordAside>
      <RecordAsideSection id="report-standard" heading={t('standard.title')} note={t('standard.hint')}>
        <p className={styles.standard}>{t('standard.value')}</p>
      </RecordAsideSection>
      <RecordAsideSection id="report-pins" heading={t('pins.title')} note={t('pins.hint')}>
        <ReportPins open={open} start={start} />
      </RecordAsideSection>
    </RecordAside>
  );
}
