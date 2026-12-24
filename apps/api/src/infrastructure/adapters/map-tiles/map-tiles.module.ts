import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppConfig } from '@api/config/configuration';
import { MAP_TILES } from '@api/contracts/map-tiles.port';
import { PmtilesMapTiles } from './pmtiles-map-tiles';

/** The map file's reader (task 292), for `core/location` alone. Absent or broken, it fails a request and never the start. */
@Module({
  providers: [
    {
      provide: MAP_TILES,
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppConfig, true>) => new PmtilesMapTiles(config.get('map', { infer: true })),
    },
  ],
  exports: [MAP_TILES],
})
export class MapTilesModule {}
