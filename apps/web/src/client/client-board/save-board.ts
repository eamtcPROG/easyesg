import type { ApiOutcome } from '@/lib/api-outcome';
import { saveWorkbook } from '../workbook-download/save-workbook';

/** S-42's workbook through the token-attaching pass-through (AD-9), the only way the browser reaches the api. */
export const BOARD_EXPORT_PATH = '/api/v1/advisor/board/export';

/** The name the file saves under where the answer names none — the api's own, so the two cannot differ in practice. */
const FALLBACK_NAME = 'easyesg-client-board.xlsx';

/**
 * S-42's export (task 118.4; FR-201): the board as a workbook, saved by the browser through `saveWorkbook`, which reads
 * the entitlement gate's refusal (403 `entitlement-not-granted`) and a whole-board refusal — a board missing a client
 * must not be filed as complete — as the api's own problems.
 */
export function saveBoard(
  input: Pick<Parameters<typeof saveWorkbook>[0], 'fetch' | 'save'> = {},
): Promise<ApiOutcome<null>> {
  return saveWorkbook({ ...input, path: BOARD_EXPORT_PATH, fallbackName: FALLBACK_NAME });
}
