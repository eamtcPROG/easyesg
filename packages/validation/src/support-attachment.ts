/**
 * What a member may attach to a request to support (task 237; `architecture.md` §12.5.6's task-237 row (4)): five
 * files at most, 20 MB together, each one of eight kinds **read from its own bytes**, never from the type the browser
 * declared — a name settles only what the bytes cannot, which of an OLE2 file's kinds it is, and that a text is a CSV.
 *
 * **Here rather than in `apps/api` for the package's stated reason** (§9.8): the api refuses a file past these bounds
 * or of another kind, and S-34 says so at the control before the file leaves, one rule at both sites.
 */
export const SUPPORT_ATTACHMENT_KIND = {
  PDF: 'pdf',
  PNG: 'png',
  JPEG: 'jpeg',
  WEBP: 'webp',
  XLSX: 'xlsx',
  XLS: 'xls',
  ODS: 'ods',
  CSV: 'csv',
} as const;

export type SupportAttachmentKind = (typeof SUPPORT_ATTACHMENT_KIND)[keyof typeof SUPPORT_ATTACHMENT_KIND];

const KINDS: readonly string[] = Object.values(SUPPORT_ATTACHMENT_KIND);

export const isSupportAttachmentKind = (value: unknown): value is SupportAttachmentKind =>
  typeof value === 'string' && KINDS.includes(value);

/** How each kind is served back — the media type the api answers a link with, whatever the upload declared. */
export const SUPPORT_ATTACHMENT_MEDIA_TYPE: Readonly<Record<SupportAttachmentKind, string>> = {
  [SUPPORT_ATTACHMENT_KIND.PDF]: 'application/pdf',
  [SUPPORT_ATTACHMENT_KIND.PNG]: 'image/png',
  [SUPPORT_ATTACHMENT_KIND.JPEG]: 'image/jpeg',
  [SUPPORT_ATTACHMENT_KIND.WEBP]: 'image/webp',
  [SUPPORT_ATTACHMENT_KIND.XLSX]: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  [SUPPORT_ATTACHMENT_KIND.XLS]: 'application/vnd.ms-excel',
  [SUPPORT_ATTACHMENT_KIND.ODS]: 'application/vnd.oasis.opendocument.spreadsheet',
  [SUPPORT_ATTACHMENT_KIND.CSV]: 'text/csv',
};

/** At most this many files a request. */
export const SUPPORT_ATTACHMENT_MAX_FILES = 5;

/** At most this many bytes, all of a request's files together — 20 MB, as the artboard says it. */
export const SUPPORT_ATTACHMENT_MAX_BYTES = 20 * 1024 * 1024;

/** The longest file name kept, in UTF-16 units — what the common file systems allow a name. */
export const SUPPORT_ATTACHMENT_NAME_MAX_LENGTH = 255;

/** The chooser's `accept`, a hint to the system's dialogue; the bytes are still what decides. */
export const SUPPORT_ATTACHMENT_ACCEPT = [
  '.pdf',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.xlsx',
  '.xls',
  '.ods',
  '.csv',
  ...Object.values(SUPPORT_ATTACHMENT_MEDIA_TYPE),
].join(',');

/** Why a set of files cannot go together — a closed vocabulary both sites word. */
export const SUPPORT_ATTACHMENTS_REFUSAL = {
  TOO_MANY: 'too_many',
  TOO_LARGE: 'too_large',
} as const;

export type SupportAttachmentsRefusal = (typeof SUPPORT_ATTACHMENTS_REFUSAL)[keyof typeof SUPPORT_ATTACHMENTS_REFUSAL];

/** Whether files of these sizes may go with one request, or why not — the count first, as the reader meets it. */
export const supportAttachmentsRefusal = (sizes: readonly number[]): SupportAttachmentsRefusal | null => {
  if (sizes.length > SUPPORT_ATTACHMENT_MAX_FILES) return SUPPORT_ATTACHMENTS_REFUSAL.TOO_MANY;
  const total = sizes.reduce((sum, size) => sum + size, 0);
  return total > SUPPORT_ATTACHMENT_MAX_BYTES ? SUPPORT_ATTACHMENTS_REFUSAL.TOO_LARGE : null;
};

/** The unit a file's size is worded in — the `select` S-34's rows and both mails' rows read. */
export const SUPPORT_ATTACHMENT_SIZE_UNIT = { KB: 'kb', MB: 'mb' } as const;

export type SupportAttachmentSizeUnit = (typeof SUPPORT_ATTACHMENT_SIZE_UNIT)[keyof typeof SUPPORT_ATTACHMENT_SIZE_UNIT];

const KIBIBYTE = 1024;
const MEBIBYTE = KIBIBYTE * KIBIBYTE;

/**
 * A file's size as a person reads it, one rounding for the screen that attaches it and the mails that name it: whole
 * kilobytes below a megabyte — never 0 KB for a file that holds anything — and megabytes to one decimal above, the
 * megabyte binary as the 20 MB bound counts it.
 */
export const supportAttachmentSize = (
  bytes: number,
): { readonly amount: number; readonly unit: SupportAttachmentSizeUnit } =>
  bytes < MEBIBYTE
    ? { amount: Math.max(1, Math.ceil(bytes / KIBIBYTE)), unit: SUPPORT_ATTACHMENT_SIZE_UNIT.KB }
    : { amount: Math.round((bytes / MEBIBYTE) * 10) / 10, unit: SUPPORT_ATTACHMENT_SIZE_UNIT.MB };

const ascii = (text: string): Uint8Array => Uint8Array.from(text, (character) => character.charCodeAt(0));

const PNG_SIGNATURE = Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
const JPEG_SIGNATURE = Uint8Array.of(0xff, 0xd8, 0xff);
const ZIP_SIGNATURE = Uint8Array.of(0x50, 0x4b, 0x03, 0x04);
const OLE2_SIGNATURE = Uint8Array.of(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1);
const PDF_MARKER = ascii('%PDF-');
const RIFF = ascii('RIFF');
const WEBP = ascii('WEBP');
/** An XLSX names its workbook part in the ZIP's directory, which stores names uncompressed. */
const XLSX_WORKBOOK = ascii('xl/workbook.xml');
/** An ODS's first entry is `mimetype`, stored uncompressed, holding the spreadsheet's media type. */
const ODS_MIMETYPE = ascii('mimetypeapplication/vnd.oasis.opendocument.spreadsheet');
/** PDF readers accept the header anywhere in the first kilobyte, so the check does too. */
const PDF_HEADER_WINDOW = 1024;

const startsWith = (bytes: Uint8Array, prefix: Uint8Array, at = 0): boolean =>
  bytes.length >= at + prefix.length && prefix.every((byte, index) => bytes[at + index] === byte);

/** Where `needle` first occurs in `bytes` at or before `limit`, or -1. */
const indexOf = (bytes: Uint8Array, needle: Uint8Array, limit = bytes.length): number => {
  const last = Math.min(limit, bytes.length - needle.length);
  for (let at = 0; at <= last; at += 1) {
    if (bytes[at] === needle[0] && startsWith(bytes, needle, at)) return at;
  }
  return -1;
};

/** A name's extension, lower-cased — compared with a kind's own spelling, which for XLS and CSV is the extension's. */
const extensionOf = (name: string): string => {
  const dot = name.lastIndexOf('.');
  return dot === -1 ? '' : name.slice(dot + 1).toLowerCase();
};

/**
 * Which of the eight kinds a file is, read from its bytes, or `null` where it is none of them. An image or a PDF is
 * known by its signature; an XLSX or an ODS is a ZIP naming its workbook; an XLS is an OLE2 compound file named `.xls`,
 * since a Word file shares the container; a CSV is a file named `.csv` holding no NUL byte, since text has no signature.
 */
export function supportAttachmentKindOf(file: { readonly bytes: Uint8Array; readonly name: string }): SupportAttachmentKind | null {
  const { bytes } = file;
  if (bytes.length === 0) return null;
  if (indexOf(bytes, PDF_MARKER, PDF_HEADER_WINDOW) !== -1) return SUPPORT_ATTACHMENT_KIND.PDF;
  if (startsWith(bytes, PNG_SIGNATURE)) return SUPPORT_ATTACHMENT_KIND.PNG;
  if (startsWith(bytes, JPEG_SIGNATURE)) return SUPPORT_ATTACHMENT_KIND.JPEG;
  if (startsWith(bytes, RIFF) && startsWith(bytes, WEBP, 8)) return SUPPORT_ATTACHMENT_KIND.WEBP;
  if (startsWith(bytes, ZIP_SIGNATURE)) {
    if (startsWith(bytes, ODS_MIMETYPE, 30)) return SUPPORT_ATTACHMENT_KIND.ODS;
    return indexOf(bytes, XLSX_WORKBOOK) === -1 ? null : SUPPORT_ATTACHMENT_KIND.XLSX;
  }
  const extension = extensionOf(file.name);
  if (startsWith(bytes, OLE2_SIGNATURE)) return extension === SUPPORT_ATTACHMENT_KIND.XLS ? SUPPORT_ATTACHMENT_KIND.XLS : null;
  return extension === SUPPORT_ATTACHMENT_KIND.CSV && !bytes.includes(0) ? SUPPORT_ATTACHMENT_KIND.CSV : null;
}
