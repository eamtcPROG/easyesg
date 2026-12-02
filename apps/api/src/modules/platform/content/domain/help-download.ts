import { LOCALES } from '@easyesg/i18n';
import {
  HELP_DOWNLOAD_FORMAT,
  HELP_DOWNLOAD_TITLE_MAX_LENGTH,
  type HelpDownloadFormat,
  isHelpDownloadFormat,
} from '../constants/help-download.constants';
import { type FieldRead, NOT_AN_OBJECT, isRecord, readOrder, readText } from './content-payload';
import { type Localized, readLocalized } from './localized';

/**
 * One language's file of a download (task 234; `architecture.md` §12.5.6's task-234 row (1)): what S-32's row says —
 * its title, its format and, for a PDF, its pages — and which committed file it is, by name and digest.
 */
export interface HelpDownloadFile {
  readonly title: string;
  readonly format: HelpDownloadFormat;
  /** A PDF's pages; `null` for a spreadsheet, which artboard 01 draws as its format alone. */
  readonly pages: number | null;
  /** The file's name inside `config/downloads/`, one directory for every download's files. */
  readonly file: string;
  /** The file's SHA-256, lower-case hex — its key in object storage, and what a read checks the bytes against. */
  readonly sha256: string;
  readonly bytes: number;
}

/** A download: its place among the others and its file in every language the build registers. */
export interface HelpDownload {
  readonly order: number;
  readonly text: Localized<HelpDownloadFile>;
}

const SHA256 = /^[0-9a-f]{64}$/u;
/** A bare name, never a path: the payload names a file inside its own directory and nothing else. */
const FILE_NAME = /^[a-z0-9][a-z0-9._-]*$/u;

const isCount = (value: unknown, least: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= least;

const readFile = (block: unknown): FieldRead<HelpDownloadFile> => {
  if (!isRecord(block)) return { fault: NOT_AN_OBJECT };
  const title = readText(block.title);
  if ('fault' in title) return { fault: `its title ${title.fault}` };
  if (title.value.length > HELP_DOWNLOAD_TITLE_MAX_LENGTH) {
    return { fault: `its title is longer than ${HELP_DOWNLOAD_TITLE_MAX_LENGTH} characters` };
  }
  const { format, pages, file, sha256, bytes } = block;
  if (!isHelpDownloadFormat(format)) return { fault: 'its format is neither pdf nor xlsx' };
  if (format === HELP_DOWNLOAD_FORMAT.PDF ? !isCount(pages, 1) : pages !== undefined) {
    return { fault: 'its pages are a whole number for a PDF, and absent for a spreadsheet' };
  }
  if (typeof file !== 'string' || !FILE_NAME.test(file) || file.includes('..') || !file.endsWith(`.${format}`)) {
    return { fault: `its file is not a bare name ending .${format}` };
  }
  if (typeof sha256 !== 'string' || !SHA256.test(sha256)) return { fault: 'its sha256 is not 64 lower-case hex digits' };
  if (!isCount(bytes, 1)) return { fault: 'its bytes are not a whole number of at least one' };
  return {
    value: { title: title.value, format, pages: isCount(pages, 1) ? pages : null, file, sha256, bytes },
  };
};

const readDownload = (payload: unknown): FieldRead<HelpDownload> => {
  if (!isRecord(payload)) return { fault: NOT_AN_OBJECT };
  const order = readOrder(payload.order);
  if ('fault' in order) return { fault: `its order ${order.fault}` };
  const text = readLocalized({ value: payload.locales, readBlock: readFile });
  if ('fault' in text) return { fault: text.fault };
  // Every language the build registers, since the files are written for each and the seed is the only publisher.
  const missing = LOCALES.find((locale) => text.value.byLocale[locale] === undefined);
  if (missing !== undefined) return { fault: `carries no ${missing} file` };
  return { value: { order: order.value, text: text.value } };
};

/** A payload read as a download, or `null` — read whole or not at all. */
export const readHelpDownload = (payload: unknown): HelpDownload | null => {
  const read = readDownload(payload);
  return 'value' in read ? read.value : null;
};

/**
 * Why the store refuses a payload of this kind, or `null` (`configuration-kind-rules.ts`), the seed loader included: one
 * the reader would not read, **or one naming a committed file that has not its digest** — so a file replaced in
 * `config/downloads/` without its artefact written again is refused at seed, as a template's registration is (task 45.3).
 * `digestOf` answers a committed file's SHA-256, or `null` where there is no such file.
 */
export const helpDownloadRefusal = (input: {
  readonly payload: unknown;
  readonly digestOf: (input: { readonly file: string }) => string | null;
}): string | null => {
  const read = readDownload(input.payload);
  if ('fault' in read) return `a download the reader would not read: ${read.fault}`;
  for (const [locale, file] of Object.entries(read.value.text.byLocale)) {
    const digest = input.digestOf({ file: file.file });
    if (digest === null) return `a download naming ${file.file} in ${locale}, which config/downloads/ does not hold`;
    if (digest !== file.sha256) return `a download whose ${locale} file, ${file.file}, has not the digest it names`;
  }
  return null;
};
