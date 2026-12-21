import { ListCard, ListCardMessage, Spinner } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { REPORTS_MESSAGES } from '../../../shared/reports-messages';
import { ReportsHeading } from '../heading/reports-heading';
import styles from '../shared/reports.module.css';

/**
 * S-06's **loading — initial** (§8.1, UX-90), on S-16's precedent: the whole body waits on one read, so there is no
 * shell worth streaming ahead of it, and this is the real heading and a status line in the card the rows will take.
 */
export async function ReportsLoading() {
  const t = await getTranslations(REPORTS_MESSAGES);
  return (
    <div className={styles.screen} data-sunken-ground>
      <ReportsHeading />
      <ListCard>
        <ListCardMessage>
          <p className="t-body" role="status">
            <Spinner /> {t('loading')}
          </p>
        </ListCardMessage>
      </ListCard>
    </div>
  );
}
