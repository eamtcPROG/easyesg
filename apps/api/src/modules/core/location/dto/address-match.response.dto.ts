import { ApiProperty } from '@nestjs/swagger';
import { ADDRESS_KIND, type AddressCandidate, type AddressKind } from '@api/contracts/address-search.port';

/** About a tenth of a metre: finer than a building is told apart, and what a stored coordinate holds. */
const COORDINATE_DECIMALS = 6;

/** One address found, its parts apart so that a form fills its own fields from it (task 292). */
export class AddressMatchResponseDto {
  @ApiProperty({
    enum: Object.values(ADDRESS_KIND),
    enumName: 'AddressKind',
    description: 'A building, a street whose number was not given or is not held, or a town or village as a whole.',
  })
  kind: AddressKind;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The street with its kind, as signed — in Romanian wherever the map names it so; null for a settlement.',
  })
  street: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'The building’s number, where the match is a building.' })
  houseNumber: string | null;

  @ApiProperty({ description: 'The town or village.' })
  settlement: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The district or county around the settlement, which tells two villages of one name apart.',
  })
  district: string | null;

  @ApiProperty({ type: String, nullable: true })
  postalCode: string | null;

  @ApiProperty({ description: 'ISO 3166 alpha-2.', example: 'MD' })
  countryCode: string;

  @ApiProperty({ description: 'Decimal degrees as a string (NFR-58).', example: '47.760633' })
  latitude: string;

  @ApiProperty({ description: 'Decimal degrees as a string (NFR-58).', example: '27.926722' })
  longitude: string;

  constructor(match: AddressCandidate) {
    this.kind = match.kind;
    this.street = match.street;
    this.houseNumber = match.houseNumber;
    this.settlement = match.settlement;
    this.district = match.district;
    this.postalCode = match.postalCode;
    this.countryCode = match.countryCode;
    this.latitude = match.point.latitude.toFixed(COORDINATE_DECIMALS);
    this.longitude = match.point.longitude.toFixed(COORDINATE_DECIMALS);
  }
}
