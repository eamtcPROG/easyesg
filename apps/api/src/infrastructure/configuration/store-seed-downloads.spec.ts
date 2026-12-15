import { createHash } from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ObjectPresence, ObjectStorage } from '@api/contracts/object-storage.port';
import { storeSeedDownloads } from './store-seed-downloads';

/** A store that remembers what it holds and what it was asked to put. */
class FakeStorage implements ObjectStorage, ObjectPresence {
  readonly objects = new Map<string, Buffer>();
  readonly puts: string[] = [];

  put(input: { readonly key: string; readonly body: Buffer }): Promise<void> {
    this.puts.push(input.key);
    this.objects.set(input.key, input.body);
    return Promise.resolve();
  }

  has(input: { readonly key: string }): Promise<boolean> {
    return Promise.resolve(this.objects.has(input.key));
  }
}

const sha = (body: Buffer) => createHash('sha256').update(body).digest('hex');

/** A seed directory holding one download over committed files, and that downloads directory. */
function fixture(options: { readonly digestOf?: (body: Buffer) => string } = {}) {
  const seedDirectory = mkdtempSync(join(tmpdir(), 'seed-'));
  const downloadsDirectory = mkdtempSync(join(tmpdir(), 'downloads-'));
  const locales: Record<string, unknown> = {};
  for (const locale of ['ro', 'en', 'ru']) {
    const body = Buffer.from(`%PDF ${locale}`);
    const file = `page.${locale}.pdf`;
    writeFileSync(join(downloadsDirectory, file), body);
    const digest = (options.digestOf ?? sha)(body);
    locales[locale] = { title: `Page ${locale}`, format: 'pdf', pages: 1, file, sha256: digest, bytes: body.length };
  }
  writeFileSync(join(seedDirectory, 'help-download.page.json'), JSON.stringify({ order: 1, locales }));
  // Another kind is not this step's.
  writeFileSync(join(seedDirectory, 'help-topic.first.json'), JSON.stringify({ order: 1, locales: {} }));
  return { seedDirectory, downloadsDirectory };
}

describe('storing the downloads the seed names', () => {
  it('stores every language’s file under its digest', async () => {
    const storage = new FakeStorage();
    const outcomes = await storeSeedDownloads({ ...fixture(), storage });
    expect(outcomes.map((outcome) => outcome.file)).toEqual(['page.ro.pdf', 'page.en.pdf', 'page.ru.pdf']);
    expect(outcomes.every((outcome) => outcome.stored)).toBe(true);
    expect(storage.objects.get(`help-downloads/${sha(Buffer.from('%PDF en'))}`)?.toString()).toBe('%PDF en');
  });

  it('puts nothing a second time', async () => {
    const storage = new FakeStorage();
    const directories = fixture();
    await storeSeedDownloads({ ...directories, storage });
    const again = await storeSeedDownloads({ ...directories, storage });
    expect(again.every((outcome) => !outcome.stored)).toBe(true);
    expect(storage.puts).toHaveLength(3);
  });

  it('refuses a committed file whose digest is not the one named, storing nothing', async () => {
    const storage = new FakeStorage();
    await expect(
      storeSeedDownloads({ ...fixture({ digestOf: () => 'f'.repeat(64) }), storage }),
    ).rejects.toThrow('page.ro.pdf');
    expect(storage.puts).toHaveLength(0);
  });
});
