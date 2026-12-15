import { PATCH_REFUSAL, XlsxPatchRefusedError } from './patch-refusal.js';
import { type CellRange, formatCell } from './workbook/cell-reference.js';
import { type CellStyle, CELL_STYLE, STYLESHEET, styleIndex } from './workbook/cell-style.js';
import { type FormattedContent, formattedBody } from './workbook/formatted-content.js';
import { NAMESPACE, XML_DECLARATION, checkedSheetName, packParts } from './workbook/new-workbook.js';
import { escapeXml } from './workbook/xml-text.js';

/**
 * A workbook of several styled sheets written from nothing (task 266; `architecture.md` §12.5.6's task-266 row (e)) —
 * the help centre's energy worksheet, which collects a year's figures and computes from them by formula.
 *
 * **Beside the one-sheet writer, and like it never through the patcher** (AD-10): a different file with no template to
 * keep. It shares the package's zip codec and its one way of writing a value, so a number Excel would alter or text a
 * cell cannot hold is refused here as a patch refuses it — and it alone writes a formula, a content no `CellValue` can be.
 *
 * **The same command is the same bytes**: every entry carries the format's zero as its stamp, and nothing reads a clock.
 */
export interface FormattedCell {
  /** Counted from 1, as A1 counts — column 1 is A. */
  readonly column: number;
  readonly content: FormattedContent;
  /** `CELL_STYLE.PLAIN` where absent. */
  readonly style?: CellStyle;
}

export interface FormattedRow {
  /** Counted from 1. A row nothing is written on is simply left out. */
  readonly row: number;
  /** In points, where the row should not take the default height. */
  readonly height?: number;
  readonly cells: readonly FormattedCell[];
}

export interface FormattedSheet {
  /** The tab's name — 1 to 31 characters, none of `[ ] : * ? / \`. */
  readonly name: string;
  /** Each column's width from A, in Excel's character units. */
  readonly columnWidths: readonly number[];
  readonly rows: readonly FormattedRow[];
  readonly merges?: readonly CellRange[];
  /** The columns at the left and the rows at the top that stay in view as the reader scrolls. */
  readonly frozen?: { readonly columns: number; readonly rows: number };
}

export interface WriteFormattedWorkbookCommand {
  /** The sheets in tab order — at least one. A formula names another by its own name, quoted. */
  readonly sheets: readonly FormattedSheet[];
  /** The file's title, its content's language (BCP 47) and who wrote it — `docProps/core.xml`. */
  readonly properties: { readonly title: string; readonly language: string; readonly creator: string };
}

const { SPREADSHEET, OFFICE_RELATIONSHIPS, PACKAGE_RELATIONSHIPS, CONTENT_TYPES } = NAMESPACE;
const CORE_PROPERTIES = 'http://schemas.openxmlformats.org/package/2006/metadata/core-properties';
const DUBLIN_CORE = 'http://purl.org/dc/elements/1.1/';
const MEDIA = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

export function writeFormattedWorkbook(command: WriteFormattedWorkbookCommand): Uint8Array {
  if (command.sheets.length === 0) {
    throw new XlsxPatchRefusedError(PATCH_REFUSAL.UNSUPPORTED_WORKBOOK, 'a workbook holds at least one sheet');
  }
  const names = command.sheets.map((sheet) => checkedSheetName(sheet.name));
  const numbers = names.map((_, index) => index + 1);

  const contentTypes =
    `${XML_DECLARATION}<Types xmlns="${CONTENT_TYPES}">` +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    `<Override PartName="/xl/workbook.xml" ContentType="${MEDIA}.sheet.main+xml"/>` +
    numbers.map((n) => `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="${MEDIA}.worksheet+xml"/>`).join('') +
    `<Override PartName="/xl/styles.xml" ContentType="${MEDIA}.styles+xml"/>` +
    '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
    '</Types>';
  const packageRels =
    `${XML_DECLARATION}<Relationships xmlns="${PACKAGE_RELATIONSHIPS}">` +
    `<Relationship Id="rId1" Type="${OFFICE_RELATIONSHIPS}/officeDocument" Target="xl/workbook.xml"/>` +
    `<Relationship Id="rId2" Type="${PACKAGE_RELATIONSHIPS}/metadata/core-properties" Target="docProps/core.xml"/>` +
    '</Relationships>';
  const { title, language, creator } = command.properties;
  const core =
    `${XML_DECLARATION}<cp:coreProperties xmlns:cp="${CORE_PROPERTIES}" xmlns:dc="${DUBLIN_CORE}">` +
    `<dc:title>${escapeXml(title)}</dc:title><dc:language>${escapeXml(language)}</dc:language>` +
    `<dc:creator>${escapeXml(creator)}</dc:creator></cp:coreProperties>`;
  // `fullCalcOnLoad` has Excel compute every formula when the file opens, its cached zero never shown.
  const workbook =
    `${XML_DECLARATION}<workbook xmlns="${SPREADSHEET}" xmlns:r="${OFFICE_RELATIONSHIPS}"><sheets>` +
    names.map((name, index) => `<sheet name="${escapeXml(name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`).join('') +
    '</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>';
  const workbookRels =
    `${XML_DECLARATION}<Relationships xmlns="${PACKAGE_RELATIONSHIPS}">` +
    numbers.map((n) => `<Relationship Id="rId${n}" Type="${OFFICE_RELATIONSHIPS}/worksheet" Target="worksheets/sheet${n}.xml"/>`).join('') +
    `<Relationship Id="rId${names.length + 1}" Type="${OFFICE_RELATIONSHIPS}/styles" Target="styles.xml"/>` +
    '</Relationships>';

  return packParts([
    ['[Content_Types].xml', contentTypes],
    ['_rels/.rels', packageRels],
    ['docProps/core.xml', core],
    ['xl/workbook.xml', workbook],
    ['xl/_rels/workbook.xml.rels', workbookRels],
    ['xl/styles.xml', STYLESHEET],
    ...command.sheets.map((sheet, index) => [`xl/worksheets/sheet${index + 1}.xml`, sheetXml(sheet)] as const),
  ]);
}

/** One sheet's part — its view, its columns, its rows in order and its merges, in the order the schema requires. */
function sheetXml(sheet: FormattedSheet): string {
  const pane =
    sheet.frozen === undefined
      ? '<sheetView workbookViewId="0"/>'
      : `<sheetView workbookViewId="0"><pane xSplit="${sheet.frozen.columns}" ySplit="${sheet.frozen.rows}" ` +
        `topLeftCell="${formatCell({ column: sheet.frozen.columns + 1, row: sheet.frozen.rows + 1 })}" ` +
        'activePane="bottomRight" state="frozen"/></sheetView>';
  const cols =
    sheet.columnWidths.length === 0
      ? ''
      : `<cols>${sheet.columnWidths
          .map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`)
          .join('')}</cols>`;
  const merges =
    sheet.merges === undefined || sheet.merges.length === 0
      ? ''
      : `<mergeCells count="${sheet.merges.length}">${sheet.merges
          .map((range) => `<mergeCell ref="${formatCell(range.start)}:${formatCell(range.end)}"/>`)
          .join('')}</mergeCells>`;
  return (
    `${XML_DECLARATION}<worksheet xmlns="${SPREADSHEET}"><sheetViews>${pane}</sheetViews>${cols}` +
    `<sheetData>${orderedRows(sheet).map(rowXml).join('')}</sheetData>${merges}</worksheet>`
  );
}

/**
 * The rows top to bottom and each row's cells left to right, as SpreadsheetML requires them — **refusing one row or
 * one cell given twice**, since which would be shown is an accident of order.
 */
function orderedRows(sheet: FormattedSheet): FormattedRow[] {
  const rows = [...sheet.rows].sort((a, b) => a.row - b.row);
  for (const [index, row] of rows.entries()) {
    const cells = [...row.cells].sort((a, b) => a.column - b.column);
    const repeated =
      rows[index - 1]?.row === row.row ? row.row : cells.find((cell, at) => cells[at - 1]?.column === cell.column);
    if (repeated !== undefined) {
      throw new XlsxPatchRefusedError(
        PATCH_REFUSAL.DUPLICATE_WRITE,
        `${sheet.name} is given ${typeof repeated === 'number' ? `row ${repeated}` : formatCell({ column: repeated.column, row: row.row })} twice`,
      );
    }
    rows[index] = { ...row, cells };
  }
  return rows;
}

function rowXml(row: FormattedRow): string {
  const height = row.height === undefined ? '' : ` ht="${row.height}" customHeight="1"`;
  const cells = row.cells
    .map((cell) => {
      const { type, children } = formattedBody(cell.content);
      const reference = formatCell({ column: cell.column, row: row.row });
      const style = styleIndex(cell.style ?? CELL_STYLE.PLAIN);
      return `<c r="${reference}" s="${style}"${type === null ? '' : ` t="${type}"`}>${children}</c>`;
    })
    .join('');
  return `<row r="${row.row}"${height}>${cells}</row>`;
}
