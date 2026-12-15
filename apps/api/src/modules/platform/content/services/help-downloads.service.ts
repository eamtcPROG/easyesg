import { createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { Locale } from '@easyesg/i18n';
import { OBJECT_READER, type ObjectReader } from '@api/contracts/object-storage.port';
import { HELP_DOWNLOAD_MEDIA_TYPE, helpDownloadObjectKey } from '../constants/help-download.constants';
import { downloadDisposition } from '../domain/download-disposition';
import type { HelpDownload, HelpDownloadFile } from '../domain/help-download';
import type { ServedItem } from '../domain/served-items';
import { HelpDownloadNotFoundError } from '../errors/content.errors';
import { PublishedContentReader } from './published-content-reader.service';

/** A download as S-32 lists it, in the language asked. */
export type ServedHelpDownload = ServedItem<HelpDownload, HelpDownloadFile>;

/** One file as it is answered: its bytes, its media type, how it is saved, and the digest that names it. */
export interface HelpDownloadBytes {
  readonly body: Buffer;
  readonly mediaType: string;
  /** `Content-Disposition`: an attachment named by the title and the format's extension. */
  readonly disposition: string;
  readonly sha256: string;
}

/**
 * S-32's downloads (task 234; `architecture.md` §12.5.6's task-234 row (3)) — the list in force, and one file read back
 * from object storage, where the seed stored it under its digest.
 *
 * **The bytes are checked against the digest the artefact names** before they are served, so an object changed under
 * its key fails the request rather than handing a reader other bytes — the template registry's rule (task 45.3). A key
 * with no object throws from the reader: a published download whose file is absent is a defect to surface (`ObjectReader`).
 */
@Injectable()
export class HelpDownloads {
  constructor(
    private readonly published: PublishedContentReader,
    @Inject(OBJECT_READER) private readonly objects: ObjectReader,
  ) {}

  list(input: { readonly locale: Locale }): readonly ServedHelpDownload[] {
    return this.published.helpDownloads(input).items;
  }

  async file(input: {
    readonly key: string;
    readonly locale: Locale;
  }): Promise<HelpDownloadBytes> {
    const download = this.list({ locale: input.locale }).find((item) => item.key === input.key);
    if (download === undefined) throw new HelpDownloadNotFoundError();
    const { sha256, title, format } = download.served.text;
    const body = await this.objects.get({ key: helpDownloadObjectKey({ sha256 }) });
    if (createHash('sha256').update(body).digest('hex') !== sha256) {
      throw new Error(`The stored file of download ${input.key} (${download.served.locale}) is not the one its artefact names`);
    }
    return {
      body,
      mediaType: HELP_DOWNLOAD_MEDIA_TYPE[format],
      disposition: downloadDisposition({ key: input.key, title, extension: format }),
      sha256,
    };
  }
}
