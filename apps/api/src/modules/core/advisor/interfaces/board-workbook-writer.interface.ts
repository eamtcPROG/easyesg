import type { Locale } from '@easyesg/i18n';
import type { BoardClient } from '../models/board.model';

/**
 * The board's workbook (task 118.4; FR-201; §12.5.6's task-118 row (3), 182/153): the board's own columns — client,
 * entity, period, due date, days remaining, completion percentage and validation state as a word — and nothing else, in
 * the reader's language. The adapter is `@easyesg/xlsx-patch`'s writer; the core holds no file format.
 */
export interface BoardWorkbookWriter {
  write(input: { readonly clients: readonly BoardClient[]; readonly locale: Locale }): Uint8Array;
}

/** DI token beside the interface, so a consumer imports one thing (CLAUDE.md, P-7). */
export const BOARD_WORKBOOK_WRITER = Symbol('BOARD_WORKBOOK_WRITER');
