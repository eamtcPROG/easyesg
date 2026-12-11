import { PATCH_REFUSAL, XlsxPatchRefusedError } from '../patch-refusal.js';
import { type CellBody, type CellValue, cellBody } from './cell-value.js';
import { escapeXml } from './xml-text.js';

/**
 * What a cell of a formatted workbook holds beyond a value (task 266; `architecture.md` §12.5.6's task-266 row (e)): a
 * formula, or nothing — a styled cell left for the reader to fill.
 *
 * **A formula is a content of the formatted writer alone, never a `CellValue`**, so the patcher still cannot write one
 * (182/32; the task-45 row (c); NFR-70): a caller composes it from cell references it laid out itself, and no text a
 * person typed becomes one — every text this package writes is an inline string.
 */
export const FORMATTED_CONTENT_KIND = {
  FORMULA: 'formula',
  BLANK: 'blank',
} as const;

export type FormattedContent =
  | CellValue
  | {
      readonly kind: typeof FORMATTED_CONTENT_KIND.FORMULA;
      /** The expression as SpreadsheetML stores it — `SUM(C6:N6)`, with no leading `=`. */
      readonly expression: string;
    }
  | { readonly kind: typeof FORMATTED_CONTENT_KIND.BLANK };

/** Excel's own bound on a formula's length, in characters. */
const MAX_FORMULA_LENGTH = 8_192;

/**
 * The element body for a content: a value as `cellBody` writes it; a formula with its result cached as zero, which
 * the workbook's `fullCalcOnLoad` has Excel recompute and LibreOffice computes anyway for a file Excel did not write
 * (the task-46 row (4)); a blank as an empty cell.
 */
export function formattedBody(content: FormattedContent): CellBody {
  switch (content.kind) {
    case FORMATTED_CONTENT_KIND.FORMULA:
      return { type: null, children: `<f>${escapeXml(checkedFormula(content.expression))}</f><v>0</v>` };
    case FORMATTED_CONTENT_KIND.BLANK:
      return { type: null, children: '' };
    default:
      return cellBody(content);
  }
}

function checkedFormula(expression: string): string {
  if (expression.length === 0 || expression.startsWith('=') || expression.length > MAX_FORMULA_LENGTH) {
    throw new XlsxPatchRefusedError(
      PATCH_REFUSAL.MALFORMED_FORMULA,
      `${JSON.stringify(expression.slice(0, 40))} is not a formula SpreadsheetML stores: 1 to ${MAX_FORMULA_LENGTH} characters, with no leading =`,
    );
  }
  return expression;
}
