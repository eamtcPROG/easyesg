import { ApiProperty } from '@nestjs/swagger';
import type { FieldStanding } from '../domain/field-standing';

/**
 * How many elements one field-standings read answers — an article names a few, and each costs a step read. A bound on
 * the route's query, so it sits with the wire shape: the service applies it and the controller describes it, and
 * neither reaches into `domain/` for it (`controllers-not-to-use-cases`; Stage 4's close).
 */
export const FIELD_STANDINGS_LIMIT = 20;

/**
 * Where one field stands in a report (task 235; `architecture.md` §12.5.6's task-235 row (4)) — the step that presents
 * it, its first row's address and whether it is answered, which S-33's *Apply this to your report* opens and words.
 */
export class FieldStandingDto {
  @ApiProperty({ example: 'GrossLocationBasedScope2GreenhouseGasEmissions' })
  readonly elementKey: string;

  @ApiProperty({ example: 'B3', description: 'The module whose wizard step presents the field.' })
  readonly module: string;

  @ApiProperty({
    description: 'The axis member of the first row the step draws for it — empty for an undimensioned field.',
  })
  readonly dimensionKey: string;

  @ApiProperty({ description: 'The position of that row among its repeats, from 0.' })
  readonly ordinal: number;

  @ApiProperty({
    description:
      'Whether any of its rows on that step holds an answer — a value, a nil return or a reason it is not available.',
  })
  readonly answered: boolean;

  constructor(standing: FieldStanding) {
    this.elementKey = standing.elementKey;
    this.module = standing.module;
    this.dimensionKey = standing.dimensionKey;
    this.ordinal = standing.ordinal;
    this.answered = standing.answered;
  }
}
