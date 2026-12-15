import { Panel, Spinner } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { PERIODS_MESSAGES } from '../shared/periods-messages';
import styles from '../shared/periods.module.css';

/**
 * S-14's create form's **loading — initial** (§8.1, UX-90), since the section reads the entity its trail names (30 Sep
 * 2026). The heading is the real one; the trail and the arrow arrive with the read, as on S-14's other record.
 */
export async function NewPeriodLoading() {
  const t = await getTranslations(`${PERIODS_MESSAGES}.record`);
  return (
    <div className={styles.record}>
      <h1 className="t-heading-1">{t('createTitle')}</h1>
      <Panel>
        <p className="t-body" role="status">
          <Spinner /> {t('createLoading')}
        </p>
      </Panel>
    </div>
  );
}
