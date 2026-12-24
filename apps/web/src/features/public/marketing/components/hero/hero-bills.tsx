import { getLocale, getTranslations } from 'next-intl/server';
import { SAMPLE_REPORT } from '../../tools/sample-report';
import { SCENE_FIT } from '../../tools/scene-fit';
import { MARKETING_MESSAGES } from '../shared/marketing-messages';
import colours from '../shared/scene.module.css';
import styles from './hero-scene.module.css';

/** Twelve months' use, as the bars an electricity bill prints. */
const MONTHS = [44, 48, 40, 34, 26, 32, 40, 38, 32, 40, 48, 54] as const;

/** The three papers a small company already has — electricity, diesel, payroll — each with its total marked. */
export async function HeroBills() {
  const [locale, t] = await Promise.all([getLocale(), getTranslations(MARKETING_MESSAGES)]);
  const fit = SCENE_FIT[locale];

  return (
    <>
      <g className={styles.rise} style={{ animationDelay: '0.1s' }}>
        <g transform="rotate(-1.5 168 652)">
          <rect className={colours.paper} x="40" y="96" width="256" height="556" />
          <rect className={colours.bill} x="40" y="96" width="256" height="54" />
          <text className={colours.paper} x="58" y="131" fontSize="24" fontWeight="600">
            {t('sample.electricity')}
          </text>
          <g className={colours.bill} opacity=".36">
            {MONTHS.map((height, month) => (
              <rect key={month} x={58 + month * 19} y={234 - height} width="12" height={height} />
            ))}
          </g>
          <rect
            className={`${colours.highlight} ${styles.sweep}`}
            style={{ animationDelay: '0.8s' }}
            x={288 - fit.electricity}
            y="250"
            width={fit.electricity}
            height="42"
          />
          <text className={colours.ink} x="280" y="281" fontSize="29" fontWeight="700" textAnchor="end">
            {t('figures.kilowattHours', { value: SAMPLE_REPORT.kilowattHours })}
          </text>
        </g>
      </g>
      <g className={styles.rise} style={{ animationDelay: '0.2s' }}>
        <g transform="rotate(-2.5 112 658)">
          <path
            className={colours.shade}
            opacity=".13"
            d="M22 338l16 -13 16 13 16 -13 16 13 16 -13 16 13 16 -13 16 13 16 -13 16 13 16 -13V658H22z"
          />
          <path
            className={colours.receipt}
            d="M12 334l16 -13 16 13 16 -13 16 13 16 -13 16 13 16 -13 16 13 16 -13 16 13 16 -13V658H12z"
          />
          <text className={colours.ink} x="30" y="376" fontSize="24" fontWeight="600">
            {t('sample.diesel')}
          </text>
          <rect
            className={`${colours.highlight} ${styles.sweep}`}
            style={{ animationDelay: '0.95s' }}
            x="24"
            y="390"
            width={fit.diesel}
            height="42"
          />
          <text className={colours.ink} x="32" y="421" fontSize="29" fontWeight="700">
            {t('figures.litres', { value: SAMPLE_REPORT.dieselLitres })}
          </text>
        </g>
      </g>
      <g className={styles.rise} style={{ animationDelay: '0.3s' }}>
        <g transform="rotate(1 200 664)">
          <rect className={colours.shade} opacity=".13" x="80" y="466" width="212" height="198" />
          <rect className={colours.paper} x="92" y="474" width="212" height="190" />
          <text className={colours.ink} x="112" y="512" fontSize="24" fontWeight="600">
            {t('sample.payroll')}
          </text>
          <rect
            className={`${colours.highlight} ${styles.sweep}`}
            style={{ animationDelay: '1.1s' }}
            x="106"
            y="526"
            width={fit.payroll}
            height="42"
          />
          <text className={colours.ink} x="114" y="557" fontSize="29" fontWeight="700">
            {t('figures.people', { count: SAMPLE_REPORT.people })}
          </text>
          <path className={colours.line} d="M112 598H232M112 628H206" strokeWidth="11" />
        </g>
      </g>
    </>
  );
}
