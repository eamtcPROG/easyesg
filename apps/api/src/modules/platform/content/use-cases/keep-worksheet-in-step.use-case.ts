import { createHash } from 'node:crypto';
import { LOCALES, type Locale } from '@easyesg/i18n';
import type { LatestFactorSets } from '@api/contracts/latest-factor-set.port';
import type { ObjectPresence, ObjectStorage } from '@api/contracts/object-storage.port';
import {
  ENERGY_WORKSHEET,
  HELP_DOWNLOAD_FORMAT,
  HELP_DOWNLOAD_MEDIA_TYPE,
  WORKSHEET_KEEPING,
  type WorksheetKeeping,
  helpDownloadObjectKey,
} from '../constants/help-download.constants';
import { readHelpDownload, sameHelpDownload } from '../domain/help-download';
import type { EnergyWorksheetWriter } from '../interfaces/energy-worksheet-writer.interface';
import type { HelpDownloadSlots } from '../interfaces/help-download-slots.interface';

/** What a keeping came to, and the revision in force after it where there is one. */
export interface KeptWorksheet {
  readonly outcome: WorksheetKeeping;
  readonly revision: number | null;
}

/** One language's block of the artefact, naming no committed file: its bytes are stored under their digest. */
interface StoredBlock {
  readonly title: string;
  readonly format: typeof HELP_DOWNLOAD_FORMAT.XLSX;
  readonly sha256: string;
  readonly bytes: number;
}

/**
 * S-32's energy worksheet made to compute with the factor set the store holds (task 266; FR-61, FR-71;
 * `architecture.md` §12.5.6's task-266 row (1), (2), (b)): written in every language from the latest window of
 * Moldova's set, each file stored under its digest, and the `help_download` slot moved to a revision naming them —
 * **only where the files differ from the ones it names**, so a change that moves no figure of the worksheet leaves no
 * revision, and running it twice is running it once.
 *
 * **The one writer of the worksheet**, run by the seed after it publishes and by the worker on every change of the set's
 * schedule, so a set published on A-05 reaches the download with no release. The files are stored before the slot names
 * them, as the seed stores its downloads (task 234): a reader never meets a revision whose file is not there. A
 * concurrent keeping that published first refuses this one's publication, which throws for its job to retry.
 */
export class KeepWorksheetInStep {
  constructor(
    private readonly factorSets: LatestFactorSets,
    private readonly writer: EnergyWorksheetWriter,
    private readonly storage: ObjectStorage & ObjectPresence,
    private readonly slots: HelpDownloadSlots,
  ) {}

  async execute(): Promise<KeptWorksheet> {
    const held = await this.slots.inForce({ key: ENERGY_WORKSHEET.KEY });
    const set = await this.factorSets.latest({ country: ENERGY_WORKSHEET.COUNTRY });
    if (set === null) return { outcome: WORKSHEET_KEEPING.NO_FACTOR_SET, revision: held?.revision ?? null };

    const locales: Partial<Record<Locale, StoredBlock>> = {};
    for (const locale of LOCALES) {
      const { title, bytes } = this.writer.write({ set, locale });
      const sha256 = createHash('sha256').update(bytes).digest('hex');
      const key = helpDownloadObjectKey({ sha256 });
      if (!(await this.storage.has({ key }))) {
        await this.storage.put({
          key,
          body: Buffer.from(bytes),
          contentType: HELP_DOWNLOAD_MEDIA_TYPE[HELP_DOWNLOAD_FORMAT.XLSX],
        });
      }
      locales[locale] = { title, format: HELP_DOWNLOAD_FORMAT.XLSX, sha256, bytes: bytes.length };
    }
    const payload = { order: ENERGY_WORKSHEET.ORDER, locales };

    const written = readHelpDownload(payload);
    if (written === null) throw new Error(`the energy worksheet written from ${set.country}/${set.revision} is not a download`);
    const heldDownload = held === null ? null : readHelpDownload(held.payload);
    if (held !== null && heldDownload !== null && sameHelpDownload({ held: heldDownload, written })) {
      return { outcome: WORKSHEET_KEEPING.UNCHANGED, revision: held.revision };
    }

    const { revision } = await this.slots.publish({
      key: ENERGY_WORKSHEET.KEY,
      payload,
      expectedRevision: held?.revision ?? 0,
    });
    return { outcome: WORKSHEET_KEEPING.PUBLISHED, revision };
  }
}
