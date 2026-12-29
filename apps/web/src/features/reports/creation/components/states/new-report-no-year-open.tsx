import { useTranslations } from 'next-intl';
import { REPORT_CREATION_MESSAGES } from '../shared/report-creation-messages';
import styles from '../shared/report-creation.module.css';

/**
 * S-39 for a reader who does not open years, in a company with none open (task 312; FR-21): that, and who opens one. No
 * act of theirs is offered, because none would help.
 *
 * **It takes focus from a script**, so *Create the report* pressed here puts the reader on the reason, as it puts them on
 * a question they can answer.
 */
export function NewReportNoYearOpen() {
  const t = useTranslations(`${REPORT_CREATION_MESSAGES}.year`);
  return (
    <p className={styles.aside} tabIndex={-1}>
      {t('noneOpen')}
    </p>
  );
}
