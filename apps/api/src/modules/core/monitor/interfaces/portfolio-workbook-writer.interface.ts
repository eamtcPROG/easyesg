import type { Locale } from '@easyesg/i18n';
import type { CombinedFigures, ProgressBoard } from '../models/portfolio.model';

/**
 * The monitor's two workbooks (task 250.3; FR-227; `architecture.md` §12.5.6's task-250 row (9)): S-47's board and
 * S-48's table, each one sheet in the reader's language, every figure with its state and every total with its coverage.
 * The adapter is `@easyesg/xlsx-patch`'s one-sheet writer, as the advisor board's is; the core holds no file format.
 */
export interface PortfolioWorkbookWriter {
  writeBoard(input: { readonly board: ProgressBoard; readonly locale: Locale }): Uint8Array;
  writeFigures(input: { readonly figures: CombinedFigures; readonly locale: Locale }): Uint8Array;
}

export const PORTFOLIO_WORKBOOK_WRITER = Symbol('PORTFOLIO_WORKBOOK_WRITER');
