import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiListResponse } from '@api/app/decorators/api-envelope.decorator';
import { RequiresRole } from '@api/modules/identity/membership/decorators/requires-role.decorator';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import { AddressMatchResponseDto } from '../dto/address-match.response.dto';
import { SearchAddressesRequestDto } from '../dto/search-addresses.request.dto';
import { LocationService } from '../services/location.service';

/**
 * `POST /api/v1/addresses/search` — S-07's *Find the site's address* (UC-19; task 292; `architecture.md` §12.5.6's
 * task-292 row (7)).
 *
 * **A `POST` that writes nothing, and that is deliberate**: an address in a query string is an address in every access
 * log between the browser and here, which NFR-30 rules out. **For whoever may write the report**: it exists to fill an
 * answer, and S-07 draws it for nobody else.
 */
@ApiTags('location')
@Controller('addresses')
export class AddressesController {
  constructor(private readonly locations: LocationService) {}

  @Post('search')
  @HttpCode(200)
  @RequiresRole(MEMBERSHIP_ROLE.EDITOR, MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'Find an address, by its street and number and its town',
    description:
      'Searched by the platform itself over the map data it holds, which is OpenStreetMap’s: no address asked for here ' +
      'is sent to anybody else, and none is logged. Typed in Russian, an address is looked for as typed and in its ' +
      'Romanian spelling. At most six are answered, the likeliest first — the town typed before any other, then the ' +
      'number typed. Nothing found is an empty list. Show “© OpenStreetMap” beside what is answered.',
  })
  @ApiListResponse(AddressMatchResponseDto, { status: 200, description: 'The likeliest addresses, best first.' })
  @ApiResponse({ status: 400, description: 'Fewer than two characters, more than two hundred, or a point off the map.' })
  @ApiResponse({
    status: 503,
    description: 'The search cannot be asked (address-search-unavailable); the address is typed by hand.',
  })
  async search(@Body() body: SearchAddressesRequestDto): Promise<AddressMatchResponseDto[]> {
    return (await this.locations.search(body)).map((match) => new AddressMatchResponseDto(match));
  }
}
