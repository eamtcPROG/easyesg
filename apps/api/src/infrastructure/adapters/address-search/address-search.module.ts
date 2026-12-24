import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppConfig } from '@api/config/configuration';
import { ADDRESS_SEARCH } from '@api/contracts/address-search.port';
import { PhotonAddressSearch } from './photon-address-search';

/**
 * The address search's client (task 292), for `core/location` alone. It opens nothing at boot: a search that is down or
 * absent fails the one request that asks it, and never the api's start.
 */
@Module({
  providers: [
    {
      provide: ADDRESS_SEARCH,
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppConfig, true>) =>
        new PhotonAddressSearch(config.get('addressSearch', { infer: true })),
    },
  ],
  exports: [ADDRESS_SEARCH],
})
export class AddressSearchModule {}
