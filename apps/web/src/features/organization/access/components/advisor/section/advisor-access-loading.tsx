import { Spinner } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { ADVISOR_ACCESS_MESSAGES } from '../shared/advisor-access-messages';
import styles from '../../styles/access.module.css';

/** *Advisor access* while its read is under way (task 119) — the region's heading stands, so nothing moves on arrival. */
export async function AdvisorAccessLoading() {
  const t = await getTranslations(ADVISOR_ACCESS_MESSAGES);
  return (
    <section className={styles.support} aria-labelledby="advisor-access-heading">
      <h2 id="advisor-access-heading" className="t-heading-2">
        {t('heading')}
      </h2>
      <p className="t-body" role="status">
        <Spinner /> {t('loading')}
      </p>
    </section>
  );
}
