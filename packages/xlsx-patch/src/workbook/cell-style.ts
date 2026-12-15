import { NAMESPACE, XML_DECLARATION } from './new-workbook.js';

/**
 * How a cell of a formatted workbook looks (task 266; `architecture.md` §12.5.6's task-266 row (e)) — a closed set of
 * roles rather than fonts and fills, so a caller says what a cell is for and the package keeps one stylesheet. Each
 * member's index in `xl/styles.xml`'s `cellXfs` is its place here, which `STYLESHEET` writes in the same order.
 */
export const CELL_STYLE = {
  /** The default: Calibri 11, no number format. */
  PLAIN: 'plain',
  /** A sheet's title — bold, 14 points. */
  TITLE: 'title',
  /** A column's heading — bold, wrapped, a rule beneath. */
  HEADING: 'heading',
  /** A cell the reader fills in — shaded, two decimals with a thousands separator. */
  INPUT: 'input',
  /** A computed figure — three decimals with a thousands separator. */
  FIGURE: 'figure',
  /** A conversion or emission factor — seven decimals, as EFRAG's own intensity cells show one. */
  FACTOR: 'factor',
  /** A paragraph of guidance — wrapped, aligned to the top. */
  GUIDE: 'guide',
  /** A total's label — bold. */
  TOTAL_LABEL: 'total_label',
  /** A total — bold, three decimals with a thousands separator. */
  TOTAL: 'total',
} as const;
export type CellStyle = (typeof CELL_STYLE)[keyof typeof CELL_STYLE];

const ORDER: readonly CellStyle[] = Object.values(CELL_STYLE);

/** The style's index in `cellXfs` — the `s` attribute a cell carries. */
export const styleIndex = (style: CellStyle): number => ORDER.indexOf(style);

/** One `cellXfs` entry per member of {@link CELL_STYLE}, in its order. */
const CELL_FORMATS: Readonly<Record<CellStyle, string>> = {
  [CELL_STYLE.PLAIN]: '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>',
  [CELL_STYLE.TITLE]: '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>',
  [CELL_STYLE.HEADING]:
    '<xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment wrapText="1" vertical="bottom"/></xf>',
  [CELL_STYLE.INPUT]: '<xf numFmtId="4" fontId="0" fillId="2" borderId="0" xfId="0" applyNumberFormat="1" applyFill="1"/>',
  [CELL_STYLE.FIGURE]: '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>',
  [CELL_STYLE.FACTOR]: '<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>',
  [CELL_STYLE.GUIDE]:
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>',
  [CELL_STYLE.TOTAL_LABEL]: '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>',
  [CELL_STYLE.TOTAL]: '<xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1"/>',
};

/** `xl/styles.xml`: the number formats, fonts, fills and borders the styles above read, then the styles themselves. */
export const STYLESHEET =
  `${XML_DECLARATION}<styleSheet xmlns="${NAMESPACE.SPREADSHEET}">` +
  '<numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.000"/><numFmt numFmtId="165" formatCode="0.0000000"/></numFmts>' +
  '<fonts count="3">' +
  '<font><sz val="11"/><name val="Calibri"/><family val="2"/></font>' +
  '<font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font>' +
  '<font><b/><sz val="14"/><name val="Calibri"/><family val="2"/></font>' +
  '</fonts>' +
  '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FFEEF4F0"/><bgColor indexed="64"/></patternFill></fill></fills>' +
  '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>' +
  '<border><left/><right/><top/><bottom style="thin"><color rgb="FF3A434C"/></bottom><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  `<cellXfs count="${ORDER.length}">${ORDER.map((style) => CELL_FORMATS[style]).join('')}</cellXfs>` +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
  '</styleSheet>';
