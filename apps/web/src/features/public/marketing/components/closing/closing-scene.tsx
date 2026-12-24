import { getLocale, getTranslations } from 'next-intl/server';
import { SAMPLE_REPORT } from '../../tools/sample-report';
import { SCENE_FIT } from '../../tools/scene-fit';
import { MARKETING_DRAWING } from '../shared/marketing-drawings';
import { MARKETING_MESSAGES } from '../shared/marketing-messages';
import colours from '../shared/scene.module.css';
import styles from './closing-scene.module.css';

/**
 * One month's electricity bill, and the leaf in front of it with a rocket that goes when the way in is pointed at or
 * focused. Decoration: the title beside it says the bill in words.
 */
export async function ClosingScene() {
  const [locale, t] = await Promise.all([getLocale(), getTranslations(MARKETING_MESSAGES)]);
  const mark = SCENE_FIT[locale].monthlyBill;

  return (
    <svg className={`${colours.scene} ${styles.scene}`} viewBox="0 0 760 540" aria-hidden="true">
      <path className={colours.shade} opacity=".15" d="M262 82H760V430L740 478H240L262 430z" />
      <g className={styles.bill}>
        <rect className={colours.paper} x="240" y="62" width="500" height="416" />
        <rect className={colours.bill} x="240" y="62" width="500" height="86" />
        <text className={colours.paper} x="700" y="119" fontSize="38" fontWeight="600" textAnchor="end">
          {t('sample.electricity')}
        </text>
        <path className={colours.line} d="M400 200H700M400 238H620" strokeWidth="14" />
        <rect className={colours.highlight} x={714 - mark} y="290" width={mark} height="80" />
        <text className={colours.ink} x="700" y="348" fontSize="50" fontWeight="700" textAnchor="end">
          {t('figures.kilowattHours', { value: SAMPLE_REPORT.monthlyKilowattHours })}
        </text>
      </g>
      <ellipse className={colours.shade} cx="206" cy="505" rx="76" ry="8" opacity=".3" />
      <image
        className={styles.rocket}
        href={MARKETING_DRAWING.ROCKET.src}
        x="272.8"
        y="121.5"
        width="133.3"
        height="164"
      />
      <image href={MARKETING_DRAWING.LEAF_LAUNCH.src} x="82.1" y="80.5" width="268.6" height="424.4" />
    </svg>
  );
}
