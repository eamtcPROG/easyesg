import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readPart } from '@easyesg/xlsx-patch';
import { readSeedEntries } from '@api/testing/seed-configuration-store';
import { HELP_DOWNLOAD_FORMAT, HELP_DOWNLOAD_KIND } from './constants/help-download.constants';
import { helpDownloadRefusal, readHelpDownload } from './domain/help-download';
import { committedDownloadDigest, downloadsDirectory } from './services/committed-download';

/**
 * The downloads `config/seed` ships and the files `config/downloads/` holds (task 234; `architecture.md` §12.5.6's
 * task-234 row (6)) — read by the rule the store refuses a publication with, so a file changed without its artefact
 * written again fails here before it fails at seed.
 *
 * **And the worksheet computes with the factors the calculator applies**: its factors sheet is held equal to the latest
 * window of the committed factor set, so publishing a new set fails here until `tools/write-help-downloads.mjs` writes
 * the worksheet again.
 */
describe('the seeded downloads (task 234)', () => {
  const entries = readSeedEntries();
  const downloads = entries.filter((entry) => entry.kind === HELP_DOWNLOAD_KIND);

  it('ships three, in the order the help centre draws them, every one readable whole', () => {
    const read = downloads.map((entry) => ({ key: entry.scope, order: readHelpDownload(entry.payload)?.order }));
    expect(read.sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((download) => download.key)).toEqual([
      'data-checklist',
      'vsme-one-page',
      'energy-worksheet',
    ]);
  });

  it('names, in every language, a committed file with the digest it states', () => {
    for (const entry of downloads) {
      const refusal = helpDownloadRefusal({
        payload: entry.payload,
        digestOf: ({ file }) => committedDownloadDigest({ directory: downloadsDirectory(), file }),
      });
      expect([entry.scope, refusal]).toEqual([entry.scope, null]);
    }
  });

  describe('the worksheet', () => {
    // The calculator's kind, written out: content reads the factor set's file and depends on nothing of calculator's.
    const factorSet = entries
      .filter((entry) => entry.kind === 'emission_factor_set' && entry.scope === 'md')
      .sort((a, b) => a.revision - b.revision)
      .at(-1)?.payload as { label: string; sources: { emissionFactor: string; units: Record<string, string> }[] };
    const expected = factorSet.sources.flatMap((source) =>
      Object.values(source.units).map((perUnit) => [perUnit, source.emissionFactor]),
    );
    const worksheet = readHelpDownload(downloads.find((entry) => entry.scope === 'energy-worksheet')?.payload);

    it.each(Object.entries(worksheet?.text.byLocale ?? {}))('in %s, applies the latest factor set', (_locale, file) => {
      expect(file.format).toBe(HELP_DOWNLOAD_FORMAT.XLSX);
      const workbook = readFileSync(join(downloadsDirectory(), file.file));
      const factors = readPart(workbook, 'xl/worksheets/sheet2.xml') ?? '';
      const value = (ref: string) => new RegExp(`<c r="${ref}"[^>]*><v>([^<]*)</v>`, 'u').exec(factors)?.[1];
      const written = expected.map((_, index) => [value(`C${index + 2}`), value(`D${index + 2}`)]);
      expect(written).toEqual(expected);
      expect(readPart(workbook, 'xl/worksheets/sheet1.xml')).toContain(factorSet.label);
    });
  });
});
