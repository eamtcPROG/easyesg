import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsString, MaxLength, Min, ValidateIf } from 'class-validator';
import { AloneOf } from '@api/app/decorators/alone-of.decorator';
import type { DisclosureValue } from '../models/disclosure-value.model';
import { DisclosureValueResponseDto } from './wizard-step.dto';

const KEY_MAX_LENGTH = 255;

/** Which row a removal takes out (task 313): its list, and its number or its member — whichever that list goes by. */
export class RemoveDisclosureRowRequestDto {
  @ApiProperty({
    example: 'IdentifierOfSiteTypedAxis',
    description: 'The list the row is in — the axis a step’s fields name as their group.',
  })
  @IsString()
  @MaxLength(KEY_MAX_LENGTH)
  axis!: string;

  @ApiPropertyOptional({
    minimum: 0,
    description: 'The row’s ordinal, in a list the reporter names each row of — a site, a subsidiary, a material.',
  })
  @ValidateIf((dto: RemoveDisclosureRowRequestDto) => dto.member === undefined || dto.ordinal !== undefined)
  @IsInt()
  @Min(0)
  ordinal?: number;

  @ApiPropertyOptional({
    example: 'AmmoniaNH3Member',
    description: 'The row’s member, in a list the standard names the rows of — a pollutant, a kind of waste, a country. Refused beside an ordinal.',
  })
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(KEY_MAX_LENGTH)
  @AloneOf('ordinal')
  member?: string;
}

/** What a removal left behind, in the shape a write of values answers — the emptied fields, and each figure they moved. */
export class RemoveDisclosureRowResponseDto {
  @ApiProperty({
    type: [DisclosureValueResponseDto],
    description: 'Each field the removal emptied, on every step that asks about the row. Empty where it was gone already.',
  })
  readonly stored: DisclosureValueResponseDto[];

  @ApiProperty({
    type: [DisclosureValueResponseDto],
    description: 'Each computed figure the removal moved, as now stored (FR-29).',
  })
  readonly recomputed: DisclosureValueResponseDto[];

  constructor(removed: { readonly stored: readonly DisclosureValue[]; readonly recomputed: readonly DisclosureValue[] }) {
    this.stored = removed.stored.map((value) => new DisclosureValueResponseDto(value));
    this.recomputed = removed.recomputed.map((value) => new DisclosureValueResponseDto(value));
  }
}
