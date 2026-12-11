/**
 * `@easyesg/xlsx-patch` — the official EFRAG VSME Digital Template, patched rather than regenerated (AD-10, FR-50).
 *
 * The surface is what the export needs and nothing it does not: write values into a template's own cells — with notes
 * on them and the file's own properties, since task 46 — and read a part of a workbook back — and, since task 118, write a one-sheet workbook from nothing, and since task 266 a workbook of several styled sheets with formulas, whose references `formatCell` spells. The zip codec and the XML splicing under them are the package's own business.
 */
export { CELL_TARGET, type CellTarget, type CellTargetKind } from './cell-target.js';
export { PATCH_REFUSAL, type PatchRefusal, XlsxPatchRefusedError } from './patch-refusal.js';
export { type CellNote, type CellWrite, type PatchWorkbookCommand, patchWorkbook } from './patch-workbook.js';
export type { DocumentProperties } from './workbook/document-properties.js';
export { readPart } from './read-part.js';
export { type WriteWorkbookCommand, writeWorkbook } from './write-workbook.js';
export {
  type FormattedCell,
  type FormattedRow,
  type FormattedSheet,
  type WriteFormattedWorkbookCommand,
  writeFormattedWorkbook,
} from './write-formatted-workbook.js';
export { CELL_STYLE, type CellStyle } from './workbook/cell-style.js';
export { FORMATTED_CONTENT_KIND, type FormattedContent } from './workbook/formatted-content.js';
export { type CellPosition, type CellRange, formatCell } from './workbook/cell-reference.js';
export { CELL_VALUE_KIND, type CellValue, type CellValueKind } from './workbook/cell-value.js';
