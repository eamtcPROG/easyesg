import { getLocale, getTranslations } from 'next-intl/server';
import { SAMPLE_REPORT } from '../../tools/sample-report';
import { SCENE_FIT } from '../../tools/scene-fit';
import { MARKETING_MESSAGES } from '../shared/marketing-messages';
import colours from '../shared/scene.module.css';
import { BILL_MONTHS } from './bill-months';
import styles from './hero-scene.module.css';

/**
 * The electricity bill behind the leaf, its total at the top, where the leaf leaves it in view.
 *
 * Drawn in `HeroBills`' units and scaled, so its mark is the width `SCENE_FIT` measured for the same words.
 */
export async function HeroPhoneBill() {
  const [locale, t] = await Promise.all([getLocale(), getTranslations(MARKETING_MESSAGES)]);

  return (
    <g className={styles.rise} style={{ animationDelay: '0.1s' }}>
      <g transform="rotate(-3 90 344) translate(8 66) scale(.76)">
        <rect className={colours.paper} width="216" height="366" />
        <rect className={colours.bill} width="216" height="48" />
        <text className={colours.paper} x="16" y="33" fontSize="24" fontWeight="600">
          {t('sample.electricity')}
        </text>
        <rect
          className={`${colours.highlight} ${styles.sweep}`}
          style={{ animationDelay: '0.8s' }}
          x="9"
          y="64"
          width={SCENE_FIT[locale].electricity}
          height="42"
        />
        <text className={colours.ink} x="17" y="95" fontSize="29" fontWeight="700">
          {t('figures.kilowattHours', { value: SAMPLE_REPORT.kilowattHours })}
        </text>
        <g className={colours.bill} opacity=".36">
          {BILL_MONTHS.map((height, month) => (
            <rect key={month} x={17 + month * 15.5} y={186 - height} width="10" height={height} />
          ))}
        </g>
        <path className={colours.line} d="M17 226H92M17 256H74M17 286H92" strokeWidth="11" />
      </g>
    </g>
  );
}
