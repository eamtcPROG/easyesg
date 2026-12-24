import { getLocale, getTranslations } from 'next-intl/server';
import { SAMPLE_REPORT } from '../../tools/sample-report';
import { SCENE_FIT } from '../../tools/scene-fit';
import { MARKETING_MESSAGES } from '../shared/marketing-messages';
import colours from '../shared/scene.module.css';

const ROWS = [
  { name: 'energy', value: SAMPLE_REPORT.energyMwh },
  { name: 'fuelEmissions', value: SAMPLE_REPORT.fuelTonnes },
  { name: 'powerEmissions', value: SAMPLE_REPORT.powerTonnes },
  { name: 'water', value: SAMPLE_REPORT.waterCubicMetres },
  { name: 'employees', value: SAMPLE_REPORT.people },
  { name: 'accidents', value: SAMPLE_REPORT.accidents },
] as const;

const FIRST_ROW = 200;
const ROW_HEIGHT = 44;

/** The report as a workbook: a figure to a row, in two of its columns. */
export async function ExcelSheet() {
  const [locale, t] = await Promise.all([getLocale(), getTranslations(MARKETING_MESSAGES)]);

  return (
    <>
      <rect className={colours.shade} x="250" y="112" width="500" height="340" opacity=".22" />
      <rect className={`${colours.paper} ${colours.edge}`} x="238" y="100" width="500" height="340" />
      <rect className={colours.accent} x="238" y="100" width="500" height="40" />
      <text className={colours.paper} x="430" y="126" fontSize="17" fontWeight="600">
        {t('sample.workbook')}
      </text>
      <path className={colours.receipt} d="M238 140h500v32h-500z" />
      <path
        className={colours.line}
        d="M238 172H738M238 216H738M238 260H738M238 304H738M238 348H738M238 392H738M630 140V440"
      />
      <g className={colours.quiet} fontSize="15" textAnchor="middle">
        {/* A workbook's own column letters, which no language changes. */}
        {/* eslint-disable no-restricted-syntax */}
        <text x="510" y="162">A</text>
        <text x="684" y="162">B</text>
        {/* eslint-enable no-restricted-syntax */}
      </g>
      <g className={colours.ink}>
        {ROWS.map((row, index) => (
          <g key={row.name}>
            <text x="430" y={FIRST_ROW + index * ROW_HEIGHT} fontSize={SCENE_FIT[locale].workbookLabelSize}>
              {t(`sample.${row.name}`)}
            </text>
            <text x="722" y={FIRST_ROW + index * ROW_HEIGHT} fontSize="17" fontWeight="600" textAnchor="end">
              {t('figures.plain', { value: row.value })}
            </text>
          </g>
        ))}
      </g>
    </>
  );
}
