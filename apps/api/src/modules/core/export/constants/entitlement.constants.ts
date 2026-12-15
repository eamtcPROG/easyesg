import { EXPORT_FORMAT, type ExportFormat } from './export.constants';

/**
 * The entitlement each export format is (task 54.2; `architecture.md` §4.6, §12.5.6's task-54.2 row (3)): a switch
 * per format, chosen by the request's `format`. `report.export.xlsx` is named here and adopted by task 53.2's
 * catalogue. A `Record` over the vocabulary, so a format added without its key does not compile.
 *
 * **The request is the seam, never the file**: a file already produced is re-downloaded as itself whatever the plan
 * holds since (FR-53, FR-104).
 */
export const EXPORT_ENTITLEMENT_KEYS: Readonly<Record<ExportFormat, string>> = {
  [EXPORT_FORMAT.PDF]: 'report.export.pdf',
  [EXPORT_FORMAT.XLSX]: 'report.export.xlsx',
};
