import { PATCH_REFUSAL, XlsxPatchRefusedError } from './patch-refusal.js';
import { formatCell } from './workbook/cell-reference.js';
import { type CellValue, cellBody } from './workbook/cell-value.js';
import { escapeXml } from './workbook/xml-text.js';
import { type EntryStamp, stampedEntry } from './zip/new-entry.js';
import type { ZipEntry } from './zip/read-zip.js';
import { writeZip } from './zip/write-zip.js';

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

/** 1 January 1980, midnight — the earliest moment a zip entry can carry, and so one that says nothing. */
const STAMP: EntryStamp = { versionMadeBy: 20, versionNeeded: 20, time: 0, date: (0 << 9) | (1 << 5) | 1 };

const SHEET_NAME_FORBIDDEN = /[[\]:*?/\\]/;
const SHEET_NAME_MAX = 31;
const ENCODER = new TextEncoder();
const XML_DECLARATION = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const SPREADSHEET = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const OFFICE_RELATIONSHIPS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACKAGE_RELATIONSHIPS = 'http://schemas.openxmlformats.org/package/2006/relationships';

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

  const parts: readonly (readonly [string, string])[] = [
    ['[Content_Types].xml', CONTENT_TYPES],
    ['_rels/.rels', PACKAGE_RELS],
    ['xl/workbook.xml', workbook],
    ['xl/_rels/workbook.xml.rels', WORKBOOK_RELS],
    ['xl/worksheets/sheet1.xml', sheetXml(command.rows)],
  ];
  const entries: ZipEntry[] = parts.map(([name, xml], index) =>
    stampedEntry({ name, content: ENCODER.encode(xml), stamp: STAMP, after: index }),
  );
  return writeZip({ entries, comment: new Uint8Array(0) });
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

function checkedSheetName(name: string): string {
  if (name.length === 0 || name.length > SHEET_NAME_MAX || SHEET_NAME_FORBIDDEN.test(name)) {
    throw new XlsxPatchRefusedError(
      PATCH_REFUSAL.MALFORMED_SHEET_NAME,
      `${JSON.stringify(name)} is not a sheet name Excel accepts: 1 to ${SHEET_NAME_MAX} characters, none of [ ] : * ? / \\`,
    );
  }
  return name;
}
