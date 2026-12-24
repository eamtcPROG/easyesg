import { getTranslations } from 'next-intl/server';
import { SAMPLE_REPORT } from '../../tools/sample-report';
import { MARKETING_MESSAGES } from '../shared/marketing-messages';
import { SceneTonnes } from '../shared/scene-tonnes';
import colours from '../shared/scene.module.css';

/** The report as a printed page: whose it is, its year, and the same figures as sentences would carry them. */
export async function PdfPage() {
  const t = await getTranslations(MARKETING_MESSAGES);

  return (
    <g transform="rotate(-4 200 250)">
      <rect className={colours.shade} x="62" y="32" width="320" height="452" opacity=".3" />
      <rect className={`${colours.paper} ${colours.edge}`} x="50" y="20" width="320" height="452" />
      <g className={`${colours.serif} ${colours.ink}`}>
        <text className={colours.quiet} x="80" y="70" fontSize="17">
          {t('sample.company')}
        </text>
        <text x="80" y="108" fontSize="31" fontWeight="600">
          {t('sample.reportOfYear')}
        </text>
        <path className={colours.rule} d="M80 128H340" strokeWidth="2" />
        <g fontSize="18">
          <text x="80" y="168">{t('sample.energy')}</text>
          <text x="80" y="206">{t('sample.emissions')}</text>
          <text x="80" y="244">{t('sample.employees')}</text>
          <g fontWeight="600" textAnchor="end">
            <text x="340" y="168">{t('figures.megawattHours', { value: SAMPLE_REPORT.energyMwh })}</text>
            <text x="340" y="206">
              <SceneTonnes value={SAMPLE_REPORT.tonnes} size={18} />
            </text>
            <text x="340" y="244">{t('figures.plain', { value: SAMPLE_REPORT.people })}</text>
          </g>
        </g>
      </g>
      <path className={colours.line} d="M80 180H340M80 218H340M80 256H340" />
      <path
        className={colours.line}
        d="M80 296H340M80 318H322M80 340H334M80 362H250M80 402H340M80 424H300"
        strokeWidth="8"
      />
    </g>
  );
}
