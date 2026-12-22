import { Module, type Provider } from '@nestjs/common';
import configuration, { APP_MODE } from '@api/config/configuration';
import { ADDRESS_SEARCH, type AddressSearch } from '@api/contracts/address-search.port';
import { MAP_TILES, type MapTiles } from '@api/contracts/map-tiles.port';
import { AddressSearchModule } from '@api/infrastructure/adapters/address-search/address-search.module';
import { MapTilesModule } from '@api/infrastructure/adapters/map-tiles/map-tiles.module';
import { AddressesController } from './controllers/addresses.controller';
import { MapController } from './controllers/map.controller';
import { LocationService } from './services/location.service';
import { ReadMap } from './use-cases/read-map.use-case';
import { SearchAddresses } from './use-cases/search-addresses.use-case';

/**
 * `core/location` — finding a site by its address and placing it on a map (UC-19; task 292; `architecture.md` §12.5.6's
 * task-292 row).
 *
 * **It stores nothing and knows no report**: it answers what the map data holds, and what a member makes of it is an
 * ordinary answer `core/disclosure` saves. Hence a module of its own rather than part of that one, and why a deployment
 * without the search or the map loses nothing but the help.
 *
 * Nothing here is registered on the worker: no job looks an address up.
 */
const { mode } = configuration();

const httpProviders: Provider[] = [
  LocationService,
  {
    provide: SearchAddresses,
    inject: [ADDRESS_SEARCH],
    useFactory: (addresses: AddressSearch) => new SearchAddresses(addresses),
  },
  { provide: ReadMap, inject: [MAP_TILES], useFactory: (tiles: MapTiles) => new ReadMap(tiles) },
];

@Module({
  imports: mode === APP_MODE.WORKER ? [] : [AddressSearchModule, MapTilesModule],
  controllers: mode === APP_MODE.WORKER ? [] : [AddressesController, MapController],
  providers: mode === APP_MODE.WORKER ? [] : httpProviders,
})
export class LocationModule {}
