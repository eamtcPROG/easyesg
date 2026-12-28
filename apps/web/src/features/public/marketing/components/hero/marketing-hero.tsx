import { getTranslations } from 'next-intl/server';
import { GROVE } from '../shared/grove';
import { MARKETING_BAND, headingIdOf } from '../shared/marketing-bands';
import { MARKETING_MESSAGES } from '../shared/marketing-messages';
import { MarketingRoom } from '../shared/marketing-room';
import { MarketingStart } from '../shared/marketing-start';
import { HeroPhoneScene } from './hero-phone-scene';
import { HeroScene } from './hero-scene';
import styles from './marketing-hero.module.css';

/** The page's opening: what the product does in six words, one sentence, the way in, and the leaf doing it. */
export async function MarketingHero() {
  const t = await getTranslations(`${MARKETING_MESSAGES}.hero`);

  return (
    <MarketingRoom
      band={MARKETING_BAND.HERO}
      trees={GROVE.LIGHT}
      words={
        <>
          <h1 id={headingIdOf(MARKETING_BAND.HERO)} className={styles.title}>
            {t('title')}
          </h1>
          <p className={styles.lede}>{t('lede')}</p>
          <div className={styles.start}>
            <MarketingStart />
          </div>
        </>
      }
      scene={
        <>
          <div className={styles.wide}>
            <HeroScene />
          </div>
          <div className={styles.phone}>
            <HeroPhoneScene />
          </div>
        </>
      }
    />
  );
}
