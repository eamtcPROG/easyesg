import { getTranslations } from 'next-intl/server';
import { TOPIC_GROUPS } from '../../tools/topic-groups';
import { BAND_GROUND, MarketingBand } from '../shared/marketing-band';
import { MARKETING_BAND } from '../shared/marketing-bands';
import { MarketingCarousel } from '../shared/marketing-carousel';
import { MARKETING_MESSAGES } from '../shared/marketing-messages';
import { MarketingTitle } from '../shared/marketing-title';
import { TopicGroupCard } from './topic-group-card';
import { TopicsFewer } from './topics-fewer';
import styles from './marketing-topics.module.css';

/**
 * What the report asks about: eleven topics on four shelves, and that a company may need fewer. On a phone each shelf
 * is a slide, which the reader moves; it does not play.
 */
export async function MarketingTopics() {
  const t = await getTranslations(`${MARKETING_MESSAGES}.topics`);
  const slides = [...TOPIC_GROUPS.map(({ key }) => t(`groups.${key}`)), t('fewer.title')];

  return (
    <MarketingBand band={MARKETING_BAND.TOPICS} ground={BAND_GROUND.PLAIN}>
      <div className={styles.head}>
        <MarketingTitle band={MARKETING_BAND.TOPICS}>{t('title')}</MarketingTitle>
      </div>
      <MarketingCarousel name={t('title')} choose={t('choose')} slides={slides}>
        <div className={styles.shelves}>
          {TOPIC_GROUPS.map((group) => (
            <TopicGroupCard key={group.key} group={group} />
          ))}
          <TopicsFewer />
        </div>
      </MarketingCarousel>
    </MarketingBand>
  );
}
