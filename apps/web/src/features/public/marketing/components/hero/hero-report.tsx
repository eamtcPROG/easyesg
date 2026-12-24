import { getLocale, getTranslations } from 'next-intl/server';
import { SAMPLE_REPORT } from '../../tools/sample-report';
import { SCENE_FIT } from '../../tools/scene-fit';
import { MARKETING_MESSAGES } from '../shared/marketing-messages';
import { SceneTonnes } from '../shared/scene-tonnes';
import colours from '../shared/scene.module.css';
import styles from './hero-scene.module.css';

/** Where a figure's line ends, and how far its mark runs past it. */
const LINE_END = 720;
const MARK_PADDING = 8;

/** The finished report: E, S and G as its three chapters, the bills' figures landing in them one after another. */
export async function HeroReport() {
  const [locale, t] = await Promise.all([getLocale(), getTranslations(MARKETING_MESSAGES)]);
  const fit = SCENE_FIT[locale];
  const landing = [
    { key: 'power', flight: styles.flyPower, y: 190, width: fit.reportPower, words: t('figures.megawattHours', { value: SAMPLE_REPORT.powerMwh }) },
    { key: 'fuel', flight: styles.flyFuel, y: 238, width: fit.reportFuel, words: t('figures.megawattHours', { value: SAMPLE_REPORT.fuelMwh }) },
    { key: 'people', flight: styles.flyPeople, y: 378, width: fit.reportPeople, words: t('figures.people', { count: SAMPLE_REPORT.people }) },
  ] as const;

  return (
    <>
      <g className={styles.rise} style={{ animationDelay: '0.15s' }}>
        <rect className={colours.paper} x="470" y="72" width="274" height="582" />
        <g className={`${colours.serif} ${colours.ink}`}>
          <text x="494" y="122" fontSize="40" fontWeight="600" letterSpacing="-.5">
            {t('sample.report')}
          </text>
          <path className={colours.rule} d="M494 142H720" strokeWidth="3" />
          <g className={colours.accent} fontSize="72" fontWeight="600" aria-hidden="true">
            {/* The three letters the report is named for, the same in every language the product speaks. */}
            {/* eslint-disable no-restricted-syntax */}
            <text x="490" y="218">E</text>
            <text x="492" y="386">S</text>
            <text x="490" y="478">G</text>
            {/* eslint-enable no-restricted-syntax */}
          </g>
          <g fontSize="26" fontWeight="600" textAnchor="end">
            <text className={styles.show} style={{ animationDelay: '2.35s' }} x={LINE_END} y="286">
              <SceneTonnes value={SAMPLE_REPORT.tonnes} size={26} />
            </text>
            <text className={styles.show} style={{ animationDelay: '2.6s' }} x={LINE_END} y="468">
              {t('figures.fines', { count: SAMPLE_REPORT.fines })}
            </text>
          </g>
        </g>
        <path className={colours.line} d="M494 314H720M494 406H720M494 498H720" strokeWidth="2" />
        <path className={colours.line} d="M494 538H720M494 570H672M494 602H706" strokeWidth="11" />
      </g>
      <g className={`${colours.serif} ${colours.ink}`} fontSize="26" fontWeight="600" textAnchor="end">
        {landing.map((figure) => (
          <g key={figure.key} className={figure.flight}>
            <rect
              className={colours.highlight}
              x={LINE_END + MARK_PADDING - figure.width}
              y={figure.y - 27}
              width={figure.width}
              height="38"
            />
            <text x={LINE_END} y={figure.y}>
              {figure.words}
            </text>
          </g>
        ))}
      </g>
    </>
  );
}
