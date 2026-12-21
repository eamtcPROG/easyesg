import { ListCard, ListCardMessage, PageHeading, Spinner } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { PERIODS_MESSAGES } from '../shared/periods-messages';
import styles from '../shared/periods.module.css';

/**
 * S-14's list's **loading — initial** (§8.1, UX-90), on S-16's precedent: the whole body waits on one read, so there is
 * no shell worth streaming ahead of it. The title and the lede are the real ones; the way back arrives with the read,
 * since it names the entity it answers.
 */
export async function PeriodsLoading() {
  const t = await getTranslations(PERIODS_MESSAGES);
  return (
    <div className={styles.screen} data-sunken-ground>
      <PageHeading title={t('title')} summary={t('lede')} />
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
