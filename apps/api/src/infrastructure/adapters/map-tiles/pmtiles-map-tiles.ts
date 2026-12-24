import { open, type FileHandle } from 'node:fs/promises';
import { PMTiles, type RangeResponse, type Source } from 'pmtiles';
import type { MapExtent, MapTileAddress, MapTiles } from '@api/contracts/map-tiles.port';

export interface PmtilesMapTilesOptions {
  /** Where the map is on this machine, or `null` where the deployment holds none. */
  readonly file: string | null;
}

/**
 * `MAP_TILES` as one PMTiles file on this machine's disk (task 292; §12.5.6's task-292 row (3)): each tile is a read at
 * an offset the file's own directory gives, so the map is a file to replace rather than a service to run, and a tile
 * costs a disk read of tens of kilobytes.
 *
 * **It opens the file when first asked and keeps it only once it has read its header**: a map that is absent or broken
 * fails that request and is looked for again at the next, so one put in place later needs no restart, and nothing here
 * can stop the api from starting.
 */
export class PmtilesMapTiles implements MapTiles {
  private opened: Promise<PMTiles> | null = null;

  constructor(private readonly options: PmtilesMapTilesOptions) {}

  async extent(): Promise<MapExtent | null> {
    let archive: PMTiles;
    try {
      archive = await this.archive();
    } catch {
      return null;
    }
    const { minLon, minLat, maxLon, maxLat, minZoom, maxZoom } = await archive.getHeader();
    return { west: minLon, south: minLat, east: maxLon, north: maxLat, minZoom, maxZoom };
  }

  async tile({ z, x, y }: MapTileAddress): Promise<Buffer | null> {
    const across = 2 ** z;
    if (x < 0 || y < 0 || x >= across || y >= across) return null;
    const archive = await this.archive();
    const found = await archive.getZxy(z, x, y);
    return found === undefined ? null : Buffer.from(found.data);
  }

  private archive(): Promise<PMTiles> {
    const opening = this.opened ?? this.open();
    this.opened = opening;
    opening.catch(() => {
      if (this.opened === opening) this.opened = null;
    });
    return opening;
  }

  private async open(): Promise<PMTiles> {
    if (this.options.file === null) throw new Error('No map file is configured');
    const handle = await open(this.options.file, 'r');
    const archive = new PMTiles(new FileSource({ file: this.options.file, handle }));
    try {
      await archive.getHeader();
    } catch (error) {
      await handle.close();
      throw error;
    }
    return archive;
  }
}

/** The file as the byte ranges the library reads it by. */
class FileSource implements Source {
  constructor(private readonly input: { readonly file: string; readonly handle: FileHandle }) {}

  getKey(): string {
    return this.input.file;
  }

  async getBytes(offset: number, length: number): Promise<RangeResponse> {
    const bytes = new Uint8Array(length);
    const { bytesRead } = await this.input.handle.read(bytes, 0, length, offset);
    return { data: bytes.buffer.slice(0, bytesRead) };
  }
}
