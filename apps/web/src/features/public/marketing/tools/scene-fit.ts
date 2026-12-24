import type { Locale } from '@easyesg/i18n';

/**
 * How wide each highlighted figure in the home's pictures is, in the picture's own units, per language.
 *
 * The pictures are SVG, whose text does not size a box behind it, and *48,200 kWh* and *48 200 кВт·ч* differ by a fifth.
 * Measured in the browser against the self-hosted type; a figure or a wording that changes is measured again.
 */
interface SceneFit {
  readonly electricity: number;
  readonly diesel: number;
  readonly payroll: number;
  readonly reportPower: number;
  readonly reportFuel: number;
  readonly reportPeople: number;
  readonly monthlyBill: number;
  /** The workbook's row labels, the longest of which must stop short of its figures. */
  readonly workbookLabelSize: number;
}

export const SCENE_FIT: Readonly<Record<Locale, SceneFit>> = {
  ro: {
    electricity: 187,
    diesel: 105,
    payroll: 165,
    reportPower: 140,
    reportFuel: 140,
    reportPeople: 151,
    monthlyBill: 280,
    workbookLabelSize: 17,
  },
  en: {
    electricity: 188,
    diesel: 106,
    payroll: 148,
    reportPower: 140,
    reportFuel: 140,
    reportPeople: 135,
    monthlyBill: 281,
    workbookLabelSize: 17,
  },
  ru: {
    electricity: 198,
    diesel: 115,
    payroll: 170,
    reportPower: 153,
    reportFuel: 153,
    reportPeople: 156,
    monthlyBill: 301,
    workbookLabelSize: 16,
  },
};
