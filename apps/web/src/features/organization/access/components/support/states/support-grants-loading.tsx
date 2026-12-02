import { Spinner } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { SUPPORT_GRANTS_MESSAGES } from '../shared/support-grants-messages';
import styles from '../../styles/access.module.css';

/** *Support access* while its read is under way (task 238) — the region's heading stands, so nothing moves on arrival. */
export async function SupportGrantsLoading() {
  const t = await getTranslations(SUPPORT_GRANTS_MESSAGES);
  return (
    <section className={styles.support} aria-labelledby="support-grants-heading">
      <h2 id="support-grants-heading" className="t-heading-2">
        {t('heading')}
      </h2>
      <p className="t-body" role="status">
        <Spinner /> {t('loading')}
      </p>
    </section>
  );
}
