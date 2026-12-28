import { getLocale, getTranslations } from 'next-intl/server';
import { SAMPLE_REPORT } from '../../tools/sample-report';
import { SCENE_FIT } from '../../tools/scene-fit';
import { MARKETING_MESSAGES } from '../shared/marketing-messages';
import { SceneTonnes } from '../shared/scene-tonnes';
import colours from '../shared/scene.module.css';
import styles from './hero-scene.module.css';

/** Where a figure's line ends, and how far its mark runs past it. */
const LINE_END = 244;
const MARK_PADDING = 8;

/**
 * The report on a phone: E, S and G with one figure or two each, and the bill's own marked as it lands.
 *
 * **The bill's figure alone is marked**, since it is the one bill in the picture. Drawn in `HeroReport`'s units and
 * scaled, so its mark is the width `SCENE_FIT` measured for the same words.
 */
export async function HeroPhoneReport() {
  const [locale, t] = await Promise.all([getLocale(), getTranslations(MARKETING_MESSAGES)]);
  const mark = SCENE_FIT[locale].reportPower;

  return (
    <g transform="translate(186 56) scale(.69)" className={colours.serif}>
      <g className={styles.rise} style={{ animationDelay: '0.15s' }}>
        <rect className={colours.paper} width="264" height="412" />
        <g className={colours.ink}>
          <text x="22" y="48" fontSize="40" fontWeight="600" letterSpacing="-.5">
            {t('sample.report')}
          </text>
          <path className={colours.rule} d="M22 68H244" strokeWidth="3" />
          <g className={colours.accent} fontSize="72" fontWeight="600" aria-hidden="true">
            {/* The three letters the report is named for, the same in every language the product speaks. */}
            {/* eslint-disable no-restricted-syntax */}
            <text x="18" y="135">E</text>
            <text x="20" y="249">S</text>
            <text x="18" y="336">G</text>
            {/* eslint-enable no-restricted-syntax */}
          </g>
          <g fontSize="26" fontWeight="600" textAnchor="end">
            <text className={styles.show} style={{ animationDelay: '1.95s' }} x={LINE_END} y="166">
              <SceneTonnes value={SAMPLE_REPORT.tonnes} size={26} />
            </text>
            <text className={styles.show} style={{ animationDelay: '2.15s' }} x={LINE_END} y="234">
              {t('figures.people', { count: SAMPLE_REPORT.people })}
            </text>
            <text className={styles.show} style={{ animationDelay: '2.35s' }} x={LINE_END} y="321">
              {t('figures.fines', { count: SAMPLE_REPORT.fines })}
            </text>
          </g>
        </g>
        <path className={colours.line} d="M22 184H244M22 271H244M22 358H244" strokeWidth="2" />
        <path className={colours.line} d="M22 386H190" strokeWidth="11" />
      </g>
      <g className={styles.flyPhone}>
        <rect className={colours.highlight} x={LINE_END + MARK_PADDING - mark} y="91" width={mark} height="38" />
        <text className={colours.ink} x={LINE_END} y="118" fontSize="26" fontWeight="600" textAnchor="end">
          {t('figures.megawattHours', { value: SAMPLE_REPORT.powerMwh })}
        </text>
      </g>
    </g>
  );
}
