import { Button, BUTTON_VARIANT } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { REPORT_CREATION_MESSAGES } from '../shared/report-creation-messages';
import styles from '../shared/report-creation.module.css';

/**
 * S-39 where no year is left to report on (task 312). **The way on is the list**, where those reports are: a year holds
 * one report, so whoever arrives here wants one that already exists.
 */
export function NewReportNoYearLeft() {
  const t = useTranslations(`${REPORT_CREATION_MESSAGES}.year`);
  return (
    <div className={styles.noneLeft}>
      <p className={styles.noneLeftText}>{t('noneLeft')}</p>
      <Button asChild variant={BUTTON_VARIANT.SECONDARY}>
        <Link href={ROUTES.REPORTS}>{t('seeReports')}</Link>
      </Button>
    </div>
  );
}
