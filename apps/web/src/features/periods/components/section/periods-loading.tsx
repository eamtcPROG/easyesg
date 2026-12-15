import { Panel, Spinner } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { PERIODS_MESSAGES } from '../shared/periods-messages';
import styles from '../shared/periods.module.css';

/**
 * S-14's list's **loading — initial** (§8.1, UX-90), on S-16's precedent: the whole body waits on one read, so there is
 * no shell worth streaming ahead of it. The title and the lede are the real ones; the trail and the arrow arrive with the
 * read, since both name the entity it answers — S-13's record's loading state draws neither, for the same reason.
 */
export async function PeriodsLoading() {
  const t = await getTranslations(PERIODS_MESSAGES);
  return (
    <div className={styles.screen}>
      <hgroup>
        <h1 className={`t-heading-1 ${styles.title}`}>{t('title')}</h1>
        <p className={`t-body ${styles.lede}`}>{t('lede')}</p>
      </hgroup>
      <Panel>
        <p className="t-body" role="status">
          <Spinner /> {t('loading')}
        </p>
      </Panel>
    </div>
  );
}
