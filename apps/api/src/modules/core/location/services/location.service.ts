import { Injectable, Logger } from '@nestjs/common';
import type { AddressCandidate } from '@api/contracts/address-search.port';
import type { MapExtent, MapTileAddress } from '@api/contracts/map-tiles.port';
import type { SearchAddressesRequestDto } from '../dto/search-addresses.request.dto';
import { AddressSearchUnavailableError } from '../errors/location.errors';
import { ReadMap } from '../use-cases/read-map.use-case';
import { SearchAddresses } from '../use-cases/search-addresses.use-case';

/**
 * The Nest-aware seam over finding and placing a site (task 292). It is where a search that could not be asked is
 * logged, since the member is told only to go on by hand — **the reason alone, never what was typed** (NFR-30).
 */
@Injectable()
export class LocationService {
  private readonly logger = new Logger(LocationService.name);

  constructor(
    private readonly addresses: SearchAddresses,
    private readonly map: ReadMap,
  ) {}

  async search({ query, near }: SearchAddressesRequestDto): Promise<AddressCandidate[]> {
    try {
      return await this.addresses.execute({
        text: query,
        near: near === undefined ? null : { latitude: Number(near.latitude), longitude: Number(near.longitude) },
      });
    } catch (error) {
      if (error instanceof AddressSearchUnavailableError) {
        this.logger.warn(`The address search could not be asked: ${String(error.cause)}`);
      }
      throw error;
    }
  }

  mapExtent(): Promise<MapExtent> {
    return this.map.extent();
  }

  mapTile(address: MapTileAddress): Promise<Buffer | null> {
    return this.map.tile(address);
  }
}
