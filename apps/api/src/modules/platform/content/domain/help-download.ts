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
  /**
   * The file's name inside `config/downloads/`, one directory for every committed download's files — or `null` for a
   * file the platform writes and stores itself, which no directory holds: the energy worksheet, written from the factor
   * set in force (task 266; `architecture.md` §12.5.6's task-266 row (c)).
   */
  readonly file: string | null;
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
  if (
    file !== undefined &&
    (typeof file !== 'string' || !FILE_NAME.test(file) || file.includes('..') || !file.endsWith(`.${format}`))
  ) {
    return { fault: `its file is not a bare name ending .${format}` };
  }
  if (typeof sha256 !== 'string' || !SHA256.test(sha256)) return { fault: 'its sha256 is not 64 lower-case hex digits' };
  if (!isCount(bytes, 1)) return { fault: 'its bytes are not a whole number of at least one' };
  return {
    value: {
      title: title.value,
      format,
      pages: isCount(pages, 1) ? pages : null,
      file: typeof file === 'string' ? file : null,
      sha256,
      bytes,
    },
  };
};

const readDownload = (payload: unknown): FieldRead<HelpDownload> => {
  if (!isRecord(payload)) return { fault: NOT_AN_OBJECT };
  const order = readOrder(payload.order);
  if ('fault' in order) return { fault: `its order ${order.fault}` };
  const text = readLocalized({ value: payload.locales, readBlock: readFile });
  if ('fault' in text) return { fault: text.fault };
  // Every language the build registers, since the files are written for each — by the seed's tool, or by the platform.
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
 * `digestOf` answers a committed file's SHA-256, or `null` where there is no such file. A block naming no file is
 * judged by the reader alone: its bytes were stored under their digest by the use case publishing it (task 266).
 */
export const helpDownloadRefusal = (input: {
  readonly payload: unknown;
  readonly digestOf: (input: { readonly file: string }) => string | null;
}): string | null => {
  const read = readDownload(input.payload);
  if ('fault' in read) return `a download the reader would not read: ${read.fault}`;
  for (const [locale, file] of Object.entries(read.value.text.byLocale)) {
    if (file.file === null) continue;
    const digest = input.digestOf({ file: file.file });
    if (digest === null) return `a download naming ${file.file} in ${locale}, which config/downloads/ does not hold`;
    if (digest !== file.sha256) return `a download whose ${locale} file, ${file.file}, has not the digest it names`;
  }
  return null;
};

/**
 * Whether two downloads say the same thing — their order and, in every language, the same title, format, pages, file
 * and bytes by digest. What lets the energy worksheet's keeping publish nothing when the set in force writes the files
 * the slot already holds (task 266), so a factor-set change that moves no figure of the worksheet leaves no revision.
 */
export const sameHelpDownload = (input: { readonly held: HelpDownload; readonly written: HelpDownload }): boolean => {
  const { held, written } = input;
  if (held.order !== written.order) return false;
  return LOCALES.every((locale) => {
    const a = held.text.byLocale[locale];
    const b = written.text.byLocale[locale];
    if (a === undefined || b === undefined) return a === b;
    return (
      a.title === b.title &&
      a.format === b.format &&
      a.pages === b.pages &&
      a.file === b.file &&
      a.sha256 === b.sha256 &&
      a.bytes === b.bytes
    );
  });
};
