/**
 * S-32's downloads (task 234; `architecture.md` §12.5.6's task-234 row (1)) — a store artefact per download, scoped by
 * its key. **Not one of `CONTENT_KIND`'s**, which are A-03's to edit: no console edits a download, so the seed is the
 * kind's one publisher. Spelled with an underscore, as the loader folds the seed file's dash.
 */
export const HELP_DOWNLOAD_KIND = 'help_download';

/** What a download is — a closed vocabulary, worded by S-32 as the format's own name. */
export const HELP_DOWNLOAD_FORMAT = {
  PDF: 'pdf',
  XLSX: 'xlsx',
} as const;

export type HelpDownloadFormat = (typeof HELP_DOWNLOAD_FORMAT)[keyof typeof HELP_DOWNLOAD_FORMAT];

/** Whether an unvalidated value is one of the formats. Beside the set, as every narrowing over a vocabulary is. */
export const isHelpDownloadFormat = (value: unknown): value is HelpDownloadFormat =>
  typeof value === 'string' && (Object.values(HELP_DOWNLOAD_FORMAT) as readonly string[]).includes(value);

/** The media type each format is served as, and the extension its saved file takes. */
export const HELP_DOWNLOAD_MEDIA_TYPE: Readonly<Record<HelpDownloadFormat, string>> = {
  [HELP_DOWNLOAD_FORMAT.PDF]: 'application/pdf',
  [HELP_DOWNLOAD_FORMAT.XLSX]: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

/** A download's title: a card's row, so a line or two at most (derived, row (1)). */
export const HELP_DOWNLOAD_TITLE_MAX_LENGTH = 120;

/**
 * Where a file is kept in object storage: **by its digest** (row (2)), so a revision in force is never overwritten by
 * its successor's file and one file is stored once whatever titles name it. The exports' bucket, a prefix of its own.
 */
export const helpDownloadObjectKey = (input: { readonly sha256: string }): string => `help-downloads/${input.sha256}`;

/** How long a browser or a cache may keep a file before asking again (row (3)) — the same bytes for everyone. */
export const HELP_DOWNLOAD_CACHE_CONTROL = 'public, max-age=300';

/**
 * The energy worksheet's slot and the set it follows (task 266; `architecture.md` §12.5.6's task-266 row (1), (d)): the
 * one download the platform writes itself, third among the three, from Moldova's factor set — the only set the seed
 * carries and the one S-09 computes with for a Moldovan organization.
 */
export const ENERGY_WORKSHEET = {
  KEY: 'energy-worksheet',
  ORDER: 3,
  COUNTRY: 'md',
} as const;

/** What one keeping of the worksheet came to — a closed vocabulary, logged by the seed and the worker. */
export const WORKSHEET_KEEPING = {
  /** The country has no readable set, so nothing was written; the slot keeps what it held. */
  NO_FACTOR_SET: 'no_factor_set',
  /** The set writes the files the slot already names, so nothing was published. */
  UNCHANGED: 'unchanged',
  /** The files were stored and the slot moved to a revision naming them. */
  PUBLISHED: 'published',
} as const;

export type WorksheetKeeping = (typeof WORKSHEET_KEEPING)[keyof typeof WORKSHEET_KEEPING];
