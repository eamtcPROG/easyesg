import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ObjectPresence, ObjectStorage } from '@api/contracts/object-storage.port';
import {
  HELP_DOWNLOAD_KIND,
  HELP_DOWNLOAD_MEDIA_TYPE,
  helpDownloadObjectKey,
} from '@api/modules/platform/content/constants/help-download.constants';
import { readHelpDownload } from '@api/modules/platform/content/domain/help-download';
import { committedDownload } from '@api/modules/platform/content/services/committed-download';
import { parseSeedName } from './seed-configuration';

/** One file the step looked at: stored now, or already there under its digest. */
export interface StoredDownloadFile {
  readonly file: string;
  readonly key: string;
  readonly stored: boolean;
}

/**
 * `config:seed`'s first step (task 234; `architecture.md` §12.5.6's task-234 row (2)): every file a `help_download`
 * seed names, put in object storage under its digest's key **before** the loader publishes the artefact naming it, so
 * no download is ever in force with no file. An object already under that key is not put again — the key is the bytes'
 * digest, so whatever is there is this file.
 *
 * **It refuses a committed file whose digest is not the one its seed names**, before anything is stored, which is the
 * kind's own publication rule asked one step earlier: storing it would put bytes in storage that no artefact can name.
 * A seed the reader would not read is passed over here and refused by the publication, which says why.
 */
export async function storeSeedDownloads(input: {
  readonly seedDirectory: string;
  readonly downloadsDirectory: string;
  readonly storage: ObjectStorage & ObjectPresence;
}): Promise<StoredDownloadFile[]> {
  const outcomes: StoredDownloadFile[] = [];
  for (const fileName of readdirSync(input.seedDirectory).sort()) {
    if (parseSeedName(fileName)?.kind !== HELP_DOWNLOAD_KIND) continue;
    const download = readHelpDownload(JSON.parse(readFileSync(resolve(input.seedDirectory, fileName), 'utf8')));
    if (download === null) continue;
    for (const file of Object.values(download.text.byLocale)) {
      // A block naming no file is the platform's to write and store (task 266) — no committed file stands behind it.
      if (file.file === null) continue;
      const body = committedDownload({ directory: input.downloadsDirectory, file: file.file });
      if (body === null) throw new Error(`${fileName} names ${file.file}, which config/downloads/ does not hold`);
      if (createHash('sha256').update(body).digest('hex') !== file.sha256) {
        throw new Error(`${fileName} names ${file.file} with a digest its committed bytes have not — write it again`);
      }
      const key = helpDownloadObjectKey({ sha256: file.sha256 });
      const stored = !(await input.storage.has({ key }));
      if (stored) await input.storage.put({ key, body, contentType: HELP_DOWNLOAD_MEDIA_TYPE[file.format] });
      outcomes.push({ file: file.file, key, stored });
    }
  }
  return outcomes;
}
