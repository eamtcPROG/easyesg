import { Controller, Get, Param, ParseIntPipe, Res, StreamableFile } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiParam, ApiProduces, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { ApiObjectResponse } from '@api/app/decorators/api-envelope.decorator';
import { NO_CONTENT_RESPONSE } from '@api/app/interceptors/global-response.interceptor';
import { RequiresRole } from '@api/modules/identity/membership/decorators/requires-role.decorator';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import { MapExtentResponseDto } from '../dto/map-extent.response.dto';
import { LocationService } from '../services/location.service';

const VECTOR_TILE = 'application/vnd.mapbox-vector-tile';

/** A day: the map changes when its file is replaced, a few times a year, and a card opened again draws at once. */
const KEPT_BY_THE_BROWSER = 'private, max-age=86400';

/**
 * `/api/v1/map` — the map a site is placed on (UC-19; task 292; `architecture.md` §12.5.6's task-292 rows (3), (7)):
 * what it covers, and its tiles.
 *
 * **Tiles leave as bytes, outside the envelope**, as an export's file does, since the map library reads them itself. An
 * address with nothing on it is 204 and as cacheable as a tile, so blank ground is asked about once; the header is set
 * once the tile is read, so a refusal is never kept for a day.
 */
@ApiTags('location')
@Controller('map')
@RequiresRole(MEMBERSHIP_ROLE.EDITOR, MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
export class MapController {
  constructor(private readonly locations: LocationService) {}

  @Get()
  @ApiOperation({
    summary: 'What the platform’s map covers',
    description:
      'Read before a map is drawn: a site outside it is given no map. The map is OpenStreetMap’s data, held and served ' +
      'by the platform; show “© OpenStreetMap” on it.',
  })
  @ApiObjectResponse(MapExtentResponseDto, { status: 200, description: 'The area covered and the zoom levels held.' })
  @ApiResponse({ status: 503, description: 'No map can be read (map-unavailable); coordinates are typed by hand.' })
  async extent(): Promise<MapExtentResponseDto> {
    return new MapExtentResponseDto(await this.locations.mapExtent());
  }

  @Get('tiles/:z/:x/:y')
  @ApiOperation({ summary: 'One tile of the map', description: 'A vector tile, in the layers of the Protomaps basemap.' })
  @ApiParam({ name: 'z', schema: { type: 'integer' } })
  @ApiParam({ name: 'x', schema: { type: 'integer' } })
  @ApiParam({ name: 'y', schema: { type: 'integer' } })
  @ApiProduces(VECTOR_TILE)
  @ApiOkResponse({ description: 'The tile.', content: { [VECTOR_TILE]: { schema: { type: 'string', format: 'binary' } } } })
  @ApiResponse({ status: 204, description: 'The map is blank there.' })
  @ApiResponse({ status: 503, description: 'No map can be read (map-unavailable).' })
  async tile(
    @Param('z', ParseIntPipe) z: number,
    @Param('x', ParseIntPipe) x: number,
    @Param('y', ParseIntPipe) y: number,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile | typeof NO_CONTENT_RESPONSE> {
    const tile = await this.locations.mapTile({ z, x, y });
    response.setHeader('Cache-Control', KEPT_BY_THE_BROWSER);
    return tile === null ? NO_CONTENT_RESPONSE : new StreamableFile(tile, { type: VECTOR_TILE });
  }
}
