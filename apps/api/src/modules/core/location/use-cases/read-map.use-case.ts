import type { MapExtent, MapTileAddress, MapTiles } from '@api/contracts/map-tiles.port';
import { MapUnavailableError } from '../errors/location.errors';

/**
 * The map a site is placed on (task 292; UC-19; `architecture.md` §12.5.6's task-292 row (3)): what it covers, which is
 * what a screen needs to know before it draws one, and its tiles one by one.
 */
export class ReadMap {
  constructor(private readonly tiles: MapTiles) {}

  async extent(): Promise<MapExtent> {
    const extent = await this.tiles.extent();
    if (extent === null) throw new MapUnavailableError();
    return extent;
  }

  /** The tile's bytes, or `null` where the map is blank there — outside what it covers, or over nothing it draws. */
  async tile(address: MapTileAddress): Promise<Buffer | null> {
    try {
      return await this.tiles.tile(address);
    } catch {
      throw new MapUnavailableError();
    }
  }
}
