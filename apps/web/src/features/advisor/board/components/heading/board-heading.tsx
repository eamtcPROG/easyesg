import { getTranslations } from 'next-intl/server';
import { BOARD_MESSAGES } from '../shared/board-messages';
import styles from '../shared/board.module.css';

/** S-42's heading (task 118.3): the title and the lede — the section's and the loading state's, so nothing moves on arrival. */
export async function BoardHeading() {
  const t = await getTranslations(BOARD_MESSAGES);
  return (
    <hgroup>
      <h1 className={`t-heading-1 ${styles.title}`}>{t('title')}</h1>
      <p className={`t-body ${styles.lede}`}>{t('lede')}</p>
    </hgroup>
  );
}
