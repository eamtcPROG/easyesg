import { getTranslations } from 'next-intl/server';
import { MARKETING_MESSAGES } from '../shared/marketing-messages';
import styles from './marketing-example.module.css';

/** That the company in the pictures is made up and its figures an example, said once, where the page ends. */
export async function MarketingExample() {
  const t = await getTranslations(`${MARKETING_MESSAGES}.closing`);

  return <p className={styles.example}>{t('example')}</p>;
}
