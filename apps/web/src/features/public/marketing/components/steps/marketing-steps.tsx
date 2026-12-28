import { getTranslations } from 'next-intl/server';
import { BAND_GROUND, MarketingBand } from '../shared/marketing-band';
import { MARKETING_BAND } from '../shared/marketing-bands';
import { MarketingCarousel } from '../shared/marketing-carousel';
import { MARKETING_DRAWING } from '../shared/marketing-drawings';
import { MARKETING_MESSAGES } from '../shared/marketing-messages';
import { MarketingTitle } from '../shared/marketing-title';
import { StepItem } from './step-item';
import styles from './marketing-steps.module.css';

const STEPS = [
  { key: 'describe', drawing: MARKETING_DRAWING.LEAF_DESCRIBE },
  { key: 'answer', drawing: MARKETING_DRAWING.LEAF_ANSWER },
  { key: 'check', drawing: MARKETING_DRAWING.LEAF_CHECK },
  { key: 'send', drawing: MARKETING_DRAWING.LEAF_SEND },
] as const;

/** From an empty report to a sent one, the leaf doing each step on one line of ground. On a phone the four play. */
export async function MarketingSteps() {
  const t = await getTranslations(`${MARKETING_MESSAGES}.steps`);

  return (
    <MarketingBand band={MARKETING_BAND.STEPS} ground={BAND_GROUND.PALE}>
      <MarketingTitle band={MARKETING_BAND.STEPS}>{t('title')}</MarketingTitle>
      <p className={styles.lede}>{t('lede')}</p>
      <MarketingCarousel name={t('title')} choose={t('choose')} slides={STEPS.map(({ key }) => t(key))} plays>
        <ol className={styles.steps}>
          {STEPS.map(({ key, drawing }) => (
            <StepItem key={key} drawing={drawing} name={t(key)} />
          ))}
        </ol>
      </MarketingCarousel>
    </MarketingBand>
  );
}
