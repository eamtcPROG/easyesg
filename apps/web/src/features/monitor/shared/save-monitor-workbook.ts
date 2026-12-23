import { saveWorkbook } from '@/client/workbook-download/save-workbook';
import type { ApiOutcome } from '@/lib/api-outcome';

/**
 * S-47's and S-48's save (tasks 250.3, 293): the one workbook at `path`, as the press `useWorkbookExport` runs. In
 * `monitor/shared/` because both screens save by it.
 */
export const saveMonitorWorkbook =
  (input: { readonly path: string; readonly fallbackName: string }) => (): Promise<ApiOutcome<null>> =>
    saveWorkbook(input);
