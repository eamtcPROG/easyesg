import { IsString, ValidateIf, validateSync } from 'class-validator';
import { AloneOf } from './alone-of.decorator';

/** *Exactly one of two*, as the two requests that ask it state it: the first required alone, the second refused beside it. */
class Either {
  @ValidateIf((dto: Either) => dto.second === undefined || dto.first !== undefined)
  @IsString()
  first?: unknown;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @AloneOf('first')
  second?: unknown;
}

const refusedFields = (given: Partial<Either>): string[] =>
  validateSync(Object.assign(new Either(), given)).map((error) => error.property);

describe('AloneOf', () => {
  it('admits either field on its own', () => {
    expect(refusedFields({ first: 'a' })).toEqual([]);
    expect(refusedFields({ second: 'b' })).toEqual([]);
  });

  it('refuses the field that carries it when both are given, naming the other', () => {
    const errors = validateSync(Object.assign(new Either(), { first: 'a', second: 'b' }));

    expect(errors.map((error) => error.property)).toEqual(['second']);
    expect(errors[0]?.constraints).toEqual({ aloneOf: 'second must not be given with first' });
  });

  it('leaves a request naming neither to the field its DTO requires', () => {
    expect(refusedFields({})).toEqual(['first']);
  });

  // `null` is a value sent, not a field left out: one that let it through would admit `{ first: null, second: 'b' }`.
  it('reads a null as given', () => {
    expect(refusedFields({ first: null, second: 'b' })).toEqual(['first', 'second']);
  });
});
