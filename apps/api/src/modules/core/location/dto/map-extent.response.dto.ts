import { ApiProperty } from '@nestjs/swagger';
import type { MapExtent } from '@api/contracts/map-tiles.port';

/** What the platform's map covers, in degrees, and how far it can be zoomed (task 292). A point outside it gets no map. */
export class MapExtentResponseDto {
  @ApiProperty({ type: Number, example: 26.6 }) west: number;
  @ApiProperty({ type: Number, example: 45.44 }) south: number;
  @ApiProperty({ type: Number, example: 30.2 }) east: number;
  @ApiProperty({ type: Number, example: 48.52 }) north: number;
  @ApiProperty({ type: 'integer', example: 0 }) minZoom: number;
  @ApiProperty({ type: 'integer', example: 15 }) maxZoom: number;

  constructor(extent: MapExtent) {
    this.west = extent.west;
    this.south = extent.south;
    this.east = extent.east;
    this.north = extent.north;
    this.minZoom = extent.minZoom;
    this.maxZoom = extent.maxZoom;
  }
}
