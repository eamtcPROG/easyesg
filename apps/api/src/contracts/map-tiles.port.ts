/**
 * The map a site is placed on, behind a port (task 292; P-7; `architecture.md` §12.5.6's task-292 row (3)) — one file of
 * vector tiles the platform holds and serves itself, so no reader's browser asks anybody else for a map and no tile
 * format's library is named outside its adapter.
 *
 * **What it covers is the file's to say, never a list of countries in code**: a wider map is a wider file.
 */
export interface MapExtent {
  readonly west: number;
  readonly south: number;
  readonly east: number;
  readonly north: number;
  readonly minZoom: number;
  readonly maxZoom: number;
}

export interface MapTileAddress {
  readonly z: number;
  readonly x: number;
  readonly y: number;
}

export interface MapTiles {
  /** What the map covers, or `null` where no map can be read — a deployment without the file, or one it cannot read. */
  extent(): Promise<MapExtent | null>;
  /** One tile's bytes, or `null` where the map holds nothing at that address. Throws where no map can be read. */
  tile(address: MapTileAddress): Promise<Buffer | null>;
}

export const MAP_TILES = Symbol('MAP_TILES');
