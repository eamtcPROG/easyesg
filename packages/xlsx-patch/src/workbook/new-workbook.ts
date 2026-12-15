import { PATCH_REFUSAL, XlsxPatchRefusedError } from '../patch-refusal.js';
import { type EntryStamp, stampedEntry } from '../zip/new-entry.js';
import type { ZipEntry } from '../zip/read-zip.js';
import { writeZip } from '../zip/write-zip.js';

/**
 * What a workbook written from nothing shares with every other one this package writes (tasks 118.4, 266): the XML
 * declaration, the three namespaces its parts are written in, Excel's rule for a sheet's name, and the zip archive its
 * parts are packed into — each entry under one fixed stamp, so the same parts are the same bytes.
 */
export const XML_DECLARATION = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

export const NAMESPACE = {
  SPREADSHEET: 'http://schemas.openxmlformats.org/spreadsheetml/2006/main',
  OFFICE_RELATIONSHIPS: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  PACKAGE_RELATIONSHIPS: 'http://schemas.openxmlformats.org/package/2006/relationships',
  CONTENT_TYPES: 'http://schemas.openxmlformats.org/package/2006/content-types',
} as const;

/** 1 January 1980, midnight — the earliest moment a zip entry can carry, and so one that says nothing. */
const STAMP: EntryStamp = { versionMadeBy: 20, versionNeeded: 20, time: 0, date: (0 << 9) | (1 << 5) | 1 };

const SHEET_NAME_FORBIDDEN = /[[\]:*?/\\]/;
const SHEET_NAME_MAX = 31;
const ENCODER = new TextEncoder();

/** A sheet's tab name as Excel accepts one — 1 to 31 characters, none of `[ ] : * ? / \` — or a refusal. */
export function checkedSheetName(name: string): string {
  if (name.length === 0 || name.length > SHEET_NAME_MAX || SHEET_NAME_FORBIDDEN.test(name)) {
    throw new XlsxPatchRefusedError(
      PATCH_REFUSAL.MALFORMED_SHEET_NAME,
      `${JSON.stringify(name)} is not a sheet name Excel accepts: 1 to ${SHEET_NAME_MAX} characters, none of [ ] : * ? / \\`,
    );
  }
  return name;
}

/** The parts, in the order given, packed as a zip archive. */
export function packParts(parts: readonly (readonly [name: string, xml: string])[]): Uint8Array {
  const entries: ZipEntry[] = parts.map(([name, xml], index) =>
    stampedEntry({ name, content: ENCODER.encode(xml), stamp: STAMP, after: index }),
  );
  return writeZip({ entries, comment: new Uint8Array(0) });
}
