import { Spinner } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { NewReportCard } from '../frame/new-report-card';
import { REPORT_CREATION_MESSAGES } from '../shared/report-creation-messages';
import styles from '../shared/report-creation.module.css';

/**
 * S-39's **loading — initial** (§8.1, UX-90), on S-16's precedent: the whole body waits on one read, so there is no
 * shell worth streaming ahead of it, and this is the real frame — its bar and its title included, since they wait on no
 * read — and a status line in the card the questions will take.
 */
export async function NewReportLoading() {
  const t = await getTranslations(REPORT_CREATION_MESSAGES);
  return (
    <div className={styles.screen} data-sunken-ground>
      <NewReportCard>
        <p className="t-body" role="status">
          <Spinner /> {t('loading')}
        </p>
      </NewReportCard>
    </div>
  );
}
