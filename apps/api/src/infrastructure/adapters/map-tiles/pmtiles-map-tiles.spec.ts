import { copyFile, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { PmtilesMapTiles } from './pmtiles-map-tiles';

/** The committed piece of the map: a few streets of Bălți, zooms 0 to 15 (`infra/compose/geo/fixture/README.md`). */
const FIXTURE = resolve(__dirname, '../../../../../../infra/compose/geo/fixture/map.pmtiles');

/** The tile holding Bălți's Strada Ștefan cel Mare at the map's deepest zoom. */
const IN_BALTI = { z: 15, x: 18926, y: 11422 };

describe('PmtilesMapTiles', () => {
  let folder: string;

  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'map-tiles-'));
  });

  afterEach(async () => {
    await rm(folder, { recursive: true, force: true });
  });

  it('says what the file covers', async () => {
    const extent = await new PmtilesMapTiles({ file: FIXTURE }).extent();

    expect(extent).toEqual({ west: 27.915, south: 47.756, east: 27.94, north: 47.77, minZoom: 0, maxZoom: 15 });
  });

  it('answers a tile as a vector tile ready to draw, not as the compressed bytes the file holds', async () => {
    const tile = await new PmtilesMapTiles({ file: FIXTURE }).tile(IN_BALTI);

    // A gzip stream begins 1f 8b; a vector tile's first byte is its first layer's field tag, 1a.
    expect(tile?.subarray(0, 1).toString('hex')).toBe('1a');
    expect(tile?.includes('Ștefan cel Mare')).toBe(true);
  });

  it('answers nothing for a place the file does not cover, and for a zoom it does not hold', async () => {
    const tiles = new PmtilesMapTiles({ file: FIXTURE });

    await expect(tiles.tile({ z: 15, x: 0, y: 0 })).resolves.toBeNull();
    await expect(tiles.tile({ z: 16, x: 37852, y: 22844 })).resolves.toBeNull();
  });

  it('answers nothing for an address no zoom has, rather than failing', async () => {
    await expect(new PmtilesMapTiles({ file: FIXTURE }).tile({ z: 2, x: 4, y: 0 })).resolves.toBeNull();
  });

  it('covers nothing where the file is absent or is not a map', async () => {
    const notAMap = join(folder, 'map.pmtiles');
    await writeFile(notAMap, 'not a map');

    await expect(new PmtilesMapTiles({ file: join(folder, 'absent.pmtiles') }).extent()).resolves.toBeNull();
    await expect(new PmtilesMapTiles({ file: notAMap }).extent()).resolves.toBeNull();
    await expect(new PmtilesMapTiles({ file: null }).extent()).resolves.toBeNull();
  });

  it('reads a map put in place after it was first asked, with no restart', async () => {
    const file = join(folder, 'map.pmtiles');
    const tiles = new PmtilesMapTiles({ file });
    await expect(tiles.extent()).resolves.toBeNull();

    await copyFile(FIXTURE, file);

    await expect(tiles.extent()).resolves.toMatchObject({ west: 27.915 });
  });
});
