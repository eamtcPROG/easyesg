import { formatCell } from './workbook/cell-reference.js';
import { type CellValue, cellBody } from './workbook/cell-value.js';
import { NAMESPACE, XML_DECLARATION, checkedSheetName, packParts } from './workbook/new-workbook.js';
import { escapeXml } from './workbook/xml-text.js';

/**
 * A one-sheet workbook written from nothing (task 118.4; `architecture.md` §12.5.6's task-118 row (3)) — the advisor
 * board's export, which has no template: rows of cells, the first row its header.
 *
 * **Beside the patcher, never through it.** The EFRAG template stays patched and never regenerated (AD-10); this is a
 * different file with no template to keep, and it shares only the package's zip codec and its one way of writing a
 * value, so a number Excel would alter or text a cell cannot hold is refused here exactly as a patch refuses it.
 *
 * **Five parts and nothing else**: the content types, the package's relationships, the workbook, its relationships and
 * the sheet. No styles, no shared strings, no document properties — every cell is an inline string, a number or a
 * boolean, which Excel and LibreOffice read with their defaults.
 *
 * **The same rows are the same bytes**: every entry carries one fixed stamp rather than the clock's.
 */
export interface WriteWorkbookCommand {
  /** The sheet's tab name — 1 to 31 characters, none of `[ ] : * ? / \`, as Excel requires. */
  readonly sheetName: string;
  /** The rows top to bottom, each row's cells left to right from column A. */
  readonly rows: readonly (readonly CellValue[])[];
}

const SPREADSHEET = NAMESPACE.SPREADSHEET;
const OFFICE_RELATIONSHIPS = NAMESPACE.OFFICE_RELATIONSHIPS;
const PACKAGE_RELATIONSHIPS = NAMESPACE.PACKAGE_RELATIONSHIPS;

const CONTENT_TYPES =
  `${XML_DECLARATION}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
  '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
  '<Default Extension="xml" ContentType="application/xml"/>' +
  '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
  '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
  '</Types>';

const PACKAGE_RELS =
  `${XML_DECLARATION}<Relationships xmlns="${PACKAGE_RELATIONSHIPS}">` +
  `<Relationship Id="rId1" Type="${OFFICE_RELATIONSHIPS}/officeDocument" Target="xl/workbook.xml"/>` +
  '</Relationships>';

const WORKBOOK_RELS =
  `${XML_DECLARATION}<Relationships xmlns="${PACKAGE_RELATIONSHIPS}">` +
  `<Relationship Id="rId1" Type="${OFFICE_RELATIONSHIPS}/worksheet" Target="worksheets/sheet1.xml"/>` +
  '</Relationships>';

export function writeWorkbook(command: WriteWorkbookCommand): Uint8Array {
  const sheetName = checkedSheetName(command.sheetName);
  const workbook =
    `${XML_DECLARATION}<workbook xmlns="${SPREADSHEET}" xmlns:r="${OFFICE_RELATIONSHIPS}">` +
    `<sheets><sheet name="${escapeXml(sheetName)}" sheetId="1" r:id="rId1"/></sheets></workbook>`;

  return packParts([
    ['[Content_Types].xml', CONTENT_TYPES],
    ['_rels/.rels', PACKAGE_RELS],
    ['xl/workbook.xml', workbook],
    ['xl/_rels/workbook.xml.rels', WORKBOOK_RELS],
    ['xl/worksheets/sheet1.xml', sheetXml(command.rows)],
  ]);
}

function sheetXml(rows: readonly (readonly CellValue[])[]): string {
  const body = rows
    .map((cells, rowIndex) => {
      const row = rowIndex + 1;
      const written = cells
        .map((value, column) => {
          const { type, children } = cellBody(value);
          const reference = formatCell({ row, column: column + 1 });
          return `<c r="${reference}"${type === null ? '' : ` t="${type}"`}>${children}</c>`;
        })
        .join('');
      return `<row r="${row}">${written}</row>`;
    })
    .join('');
  return `${XML_DECLARATION}<worksheet xmlns="${SPREADSHEET}"><sheetData>${body}</sheetData></worksheet>`;
}
