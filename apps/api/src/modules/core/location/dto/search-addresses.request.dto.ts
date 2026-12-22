import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsObject, Length, Matches, ValidateIf, ValidateNested } from 'class-validator';
import { Trim } from '@api/app/decorators/trim.decorator';

/** Degrees as a decimal string, as every coordinate on the wire is (NFR-58). */
const LATITUDE = /^-?(?:[0-8]?\d(?:\.\d{1,6})?|90(?:\.0{1,6})?)$/u;
const LONGITUDE = /^-?(?:(?:1[0-7]\d|\d{1,2})(?:\.\d{1,6})?|180(?:\.0{1,6})?)$/u;

/** One letter names no address, and nothing a person would type as one is longer than this. */
const ADDRESS_MIN_LENGTH = 2;
const ADDRESS_MAX_LENGTH = 200;

export class NearbyPointDto {
  @ApiProperty({ example: '47.761200', description: 'Decimal degrees as a string.' })
  @Matches(LATITUDE)
  latitude!: string;

  @ApiProperty({ example: '27.928900', description: 'Decimal degrees as a string.' })
  @Matches(LONGITUDE)
  longitude!: string;
}

/** What was typed, in the body and never the address of the request, so that no access log keeps it (NFR-30). */
export class SearchAddressesRequestDto {
  @ApiProperty({
    minLength: ADDRESS_MIN_LENGTH,
    maxLength: ADDRESS_MAX_LENGTH,
    example: 'Strada Independenței 12, Bălți',
    description: 'The address as typed, in Romanian or in Russian, with or without diacritics.',
  })
  @Trim()
  @Length(ADDRESS_MIN_LENGTH, ADDRESS_MAX_LENGTH)
  query!: string;

  @ApiPropertyOptional({
    type: NearbyPointDto,
    description: 'Where another site of the report is: of addresses alike, the nearer is answered first.',
  })
  @ValidateIf((_, value) => value !== undefined)
  @IsObject()
  @ValidateNested()
  @Type(() => NearbyPointDto)
  near?: NearbyPointDto;
}
