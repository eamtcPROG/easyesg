import { readSeedEntries } from '@api/testing/seed-configuration-store';
import { ENERGY_WORKSHEET, HELP_DOWNLOAD_KIND } from './constants/help-download.constants';
import { helpDownloadRefusal, readHelpDownload } from './domain/help-download';
import { committedDownloadDigest, downloadsDirectory } from './services/committed-download';

/**
 * The downloads `config/seed` ships and the files `config/downloads/` holds (task 234; `architecture.md` §12.5.6's
 * task-234 row (6)) — read by the rule the store refuses a publication with, so a file changed without its artefact
 * written again fails here before it fails at seed.
 *
 * **The energy worksheet is not among them since task 266** (§12.5.6's task-266 row (2)): it is written from the factor
 * set the store holds, by `KeepWorksheetInStep`, and a seed carrying it would publish over the platform's revision. That
 * it computes with the set is `xlsx-energy-worksheet.writer.spec.ts`'s to hold.
 */
describe('the seeded downloads (task 234)', () => {
  const entries = readSeedEntries();
  const downloads = entries.filter((entry) => entry.kind === HELP_DOWNLOAD_KIND);

  it('ships the two committed ones, in the order the help centre draws them, every one readable whole', () => {
    const read = downloads.map((entry) => ({ key: entry.scope, order: readHelpDownload(entry.payload)?.order }));
    expect(read.sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((download) => download.key)).toEqual([
      'data-checklist',
      'vsme-one-page',
    ]);
  });

  it('leaves the worksheet’s place, third, to the one the platform writes', () => {
    const orders = downloads.map((entry) => readHelpDownload(entry.payload)?.order);
    expect(orders).not.toContain(ENERGY_WORKSHEET.ORDER);
    expect(downloads.map((entry) => entry.scope)).not.toContain(ENERGY_WORKSHEET.KEY);
  });

  it('names, in every language, a committed file with the digest it states', () => {
    for (const entry of downloads) {
      const read = readHelpDownload(entry.payload);
      expect(Object.values(read?.text.byLocale ?? {}).every((file) => file.file !== null)).toBe(true);
      const refusal = helpDownloadRefusal({
        payload: entry.payload,
        digestOf: ({ file }) => committedDownloadDigest({ directory: downloadsDirectory(), file }),
      });
      expect([entry.scope, refusal]).toEqual([entry.scope, null]);
    }
  });
});
