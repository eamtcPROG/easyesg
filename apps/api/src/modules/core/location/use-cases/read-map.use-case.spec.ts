import type { MapExtent, MapTiles } from '@api/contracts/map-tiles.port';
import { MapUnavailableError } from '../errors/location.errors';
import { ReadMap } from './read-map.use-case';

const EXTENT: MapExtent = { west: 26.6, south: 45.4, east: 30.2, north: 48.5, minZoom: 0, maxZoom: 15 };

const held = (over: Partial<MapTiles> = {}): MapTiles => ({
  extent: () => Promise.resolve(EXTENT),
  tile: () => Promise.resolve(Buffer.from('tile')),
  ...over,
});

describe('ReadMap', () => {
  it('says what the map covers', async () => {
    await expect(new ReadMap(held()).extent()).resolves.toEqual(EXTENT);
  });

  it('says the map is unavailable where none can be read', async () => {
    await expect(new ReadMap(held({ extent: () => Promise.resolve(null) })).extent()).rejects.toBeInstanceOf(MapUnavailableError);
  });

  it('answers a tile, and nothing where the map holds none', async () => {
    const address = { z: 15, x: 18923, y: 11442 };
    await expect(new ReadMap(held()).tile(address)).resolves.toEqual(Buffer.from('tile'));
    await expect(new ReadMap(held({ tile: () => Promise.resolve(null) })).tile(address)).resolves.toBeNull();
  });

  it('says a tile’s map is unavailable where it cannot be read', async () => {
    const broken = held({ tile: () => Promise.reject(new Error('ENOENT')) });
    await expect(new ReadMap(broken).tile({ z: 0, x: 0, y: 0 })).rejects.toBeInstanceOf(MapUnavailableError);
  });
});
