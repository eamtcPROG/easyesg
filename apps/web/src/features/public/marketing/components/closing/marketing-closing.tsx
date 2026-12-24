import { getTranslations } from 'next-intl/server';
import { GROVE } from '../shared/grove';
import { MARKETING_BAND, headingIdOf } from '../shared/marketing-bands';
import { MARKETING_MESSAGES } from '../shared/marketing-messages';
import { MarketingRoom } from '../shared/marketing-room';
import { MarketingStart } from '../shared/marketing-start';
import { ClosingScene } from './closing-scene';
import styles from './marketing-closing.module.css';

/** The page's last word: the first step is one bill, and the way in stands beside it. */
export async function MarketingClosing() {
  const t = await getTranslations(`${MARKETING_MESSAGES}.closing`);

  return (
    <MarketingRoom
      band={MARKETING_BAND.CLOSING}
      trees={GROVE.SUN}
      words={
        <>
          <h2 id={headingIdOf(MARKETING_BAND.CLOSING)} className={styles.title}>
            {t('title')}
          </h2>
          <MarketingStart />
        </>
      }
      scene={<ClosingScene />}
    />
  );
}
