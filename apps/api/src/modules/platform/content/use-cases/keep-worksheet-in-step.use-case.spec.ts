import { createHash } from 'node:crypto';
import { LOCALES, type Locale } from '@easyesg/i18n';
import type { LatestFactorSet, LatestFactorSets } from '@api/contracts/latest-factor-set.port';
import { ENERGY_WORKSHEET, WORKSHEET_KEEPING, helpDownloadObjectKey } from '../constants/help-download.constants';
import { readHelpDownload } from '../domain/help-download';
import type { EnergyWorksheetWriter } from '../interfaces/energy-worksheet-writer.interface';
import type { HeldDownload, HelpDownloadSlots } from '../interfaces/help-download-slots.interface';
import { KeepWorksheetInStep } from './keep-worksheet-in-step.use-case';

const set = (label: string): LatestFactorSet => ({ country: 'md', revision: 1, label, sources: [] });

/** Writes a file whose bytes are the set's label and the language — so a moved label moves every digest. */
const writer: EnergyWorksheetWriter = {
  write: ({ set: written, locale }) => ({
    title: `Worksheet (${locale})`,
    bytes: new TextEncoder().encode(`${written.label}/${locale}`),
  }),
};

const digestOf = (label: string, locale: Locale) =>
  createHash('sha256').update(`${label}/${locale}`).digest('hex');

class FakeStorage {
  readonly objects = new Map<string, Buffer>();
  readonly puts: string[] = [];
  put(input: { readonly key: string; readonly body: Buffer; readonly contentType: string }): Promise<void> {
    this.puts.push(input.key);
    this.objects.set(input.key, input.body);
    return Promise.resolve();
  }
  has(input: { readonly key: string }): Promise<boolean> {
    return Promise.resolve(this.objects.has(input.key));
  }
}

/** The store's refusal of a publication made against a revision no longer in force, as the port's adapter throws it. */
class RevisionMoved extends Error {}

/** The slot as the store keeps it, refusing a publication against any revision but the one in force. */
class FakeSlots implements HelpDownloadSlots {
  held: HeldDownload | null = null;
  readonly publications: Record<string, unknown>[] = [];
  inForce(): Promise<HeldDownload | null> {
    return Promise.resolve(this.held);
  }
  publish(input: {
    readonly key: string;
    readonly payload: Record<string, unknown>;
    readonly expectedRevision: number;
  }): Promise<{ readonly revision: number }> {
    expect(input.key).toBe(ENERGY_WORKSHEET.KEY);
    const inForce = this.held?.revision ?? 0;
    if (input.expectedRevision !== inForce) {
      return Promise.reject(new RevisionMoved(`revision ${inForce} is in force, not ${input.expectedRevision}`));
    }
    this.held = { revision: inForce + 1, payload: input.payload };
    this.publications.push(input.payload);
    return Promise.resolve({ revision: inForce + 1 });
  }
}

describe('KeepWorksheetInStep (task 266)', () => {
  let latest: LatestFactorSet | null;
  let storage: FakeStorage;
  let slots: FakeSlots;
  const factorSets: LatestFactorSets = { latest: () => Promise.resolve(latest) };
  const keep = () => new KeepWorksheetInStep(factorSets, writer, storage, slots).execute();

  beforeEach(() => {
    latest = set('2026.1');
    storage = new FakeStorage();
    slots = new FakeSlots();
  });

  it('stores each language’s file under its digest and publishes the slot naming them, third, with no file', async () => {
    await expect(keep()).resolves.toEqual({ outcome: WORKSHEET_KEEPING.PUBLISHED, revision: 1 });

    expect([...storage.objects.keys()].sort()).toEqual(
      LOCALES.map((locale) => helpDownloadObjectKey({ sha256: digestOf('2026.1', locale) })).sort(),
    );
    const published = readHelpDownload(slots.publications[0]);
    expect(published?.order).toBe(ENERGY_WORKSHEET.ORDER);
    for (const locale of LOCALES) {
      expect(published?.text.byLocale[locale]).toEqual({
        title: `Worksheet (${locale})`,
        format: 'xlsx',
        pages: null,
        file: null,
        sha256: digestOf('2026.1', locale),
        bytes: `2026.1/${locale}`.length,
      });
    }
  });

  it('publishes nothing where the set writes the files the slot already names', async () => {
    await keep();
    storage.puts.length = 0;
    await expect(keep()).resolves.toEqual({ outcome: WORKSHEET_KEEPING.UNCHANGED, revision: 1 });
    expect(slots.publications).toHaveLength(1);
    expect(storage.puts).toEqual([]);
  });

  it('moves the slot when the latest set moves, against the revision it read', async () => {
    await keep();
    latest = set('2027.1');
    await expect(keep()).resolves.toEqual({ outcome: WORKSHEET_KEEPING.PUBLISHED, revision: 2 });
    expect(readHelpDownload(slots.held?.payload)?.text.byLocale.en?.sha256).toBe(digestOf('2027.1', 'en'));
  });

  it('writes nothing where the country has no readable set, and leaves the slot as it was', async () => {
    await keep();
    latest = null;
    storage.puts.length = 0;
    await expect(keep()).resolves.toEqual({ outcome: WORKSHEET_KEEPING.NO_FACTOR_SET, revision: 1 });
    expect(storage.puts).toEqual([]);
    expect(slots.publications).toHaveLength(1);
  });

  it('replaces a slot it cannot read rather than comparing with it', async () => {
    slots.held = { revision: 3, payload: { order: 3 } };
    await expect(keep()).resolves.toEqual({ outcome: WORKSHEET_KEEPING.PUBLISHED, revision: 4 });
  });

  it('throws where a concurrent keeping published first, for its job to retry', async () => {
    const racing = new FakeSlots();
    racing.inForce = () => Promise.resolve(null);
    racing.held = { revision: 1, payload: {} };
    await expect(new KeepWorksheetInStep(factorSets, writer, storage, racing).execute()).rejects.toBeInstanceOf(
      RevisionMoved,
    );
  });
});
