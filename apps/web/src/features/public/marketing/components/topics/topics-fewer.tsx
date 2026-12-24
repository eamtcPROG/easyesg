import { getTranslations } from 'next-intl/server';
import { Drawing } from '../shared/drawing';
import { MARKETING_DRAWING } from '../shared/marketing-drawings';
import { MARKETING_MESSAGES } from '../shared/marketing-messages';
import styles from './topics-fewer.module.css';

/** The last card, on the highlighter's yellow: eleven is the most, and the product says which apply. */
export async function TopicsFewer() {
  const t = await getTranslations(`${MARKETING_MESSAGES}.topics.fewer`);

  return (
    <div className={styles.card}>
      <div className={styles.words}>
        <h3 className={styles.title}>{t('title')}</h3>
        <p className={styles.body}>{t('body')}</p>
      </div>
      <Drawing drawing={MARKETING_DRAWING.LEAF_SHRUG} className={styles.leaf} />
    </div>
  );
}
