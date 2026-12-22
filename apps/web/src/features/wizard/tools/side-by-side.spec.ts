import { describe, expect, it } from 'vitest';
import { pairsOf, rowsOf } from './side-by-side';

/** Which of a classification row's figures stand beside each other (task 290). */
const field = (elementKey: string, ...unitCodes: string[]) => ({ elementKey, unitCodes });
const waste = [
  field('DivertedVolume', 'm3'),
  field('DivertedMass', 'kg'),
  field('DisposedVolume', 'm3'),
  field('DisposedMass', 'kg'),
  field('TotalVolume', 'm3'),
  field('TotalMass', 'kg'),
];
const keysOf = (rows: readonly (readonly { readonly elementKey: string }[])[]) =>
  rows.map((row) => row.map((cell) => cell.elementKey));

describe('pairsOf and rowsOf', () => {
  it('sets a quantity’s volume beside its mass, a pair to a row', () => {
    expect(keysOf(rowsOf({ fields: waste, pairs: pairsOf(waste) }))).toEqual([
      ['DivertedVolume', 'DivertedMass'],
      ['DisposedVolume', 'DisposedMass'],
      ['TotalVolume', 'TotalMass'],
    ]);
  });

  it('never pairs what the filter left of two different quantities', () => {
    const left = [waste[1], waste[2]];
    expect(keysOf(rowsOf({ fields: left, pairs: pairsOf(waste) }))).toEqual([['DivertedMass'], ['DisposedVolume']]);
  });

  it('pairs nothing where the figures are not two measures of one thing', () => {
    const pollutant = [field('Air', 'kg', 't'), field('Water', 'kg', 't'), field('Soil', 'kg', 't')];
    expect(pairsOf(pollutant).size).toBe(0);
    expect(keysOf(rowsOf({ fields: pollutant, pairs: pairsOf(pollutant) }))).toEqual([['Air'], ['Water'], ['Soil']]);
    expect(pairsOf([field('Employees')]).size).toBe(0);
    // Four figures in one unit are four figures, however even their number.
    expect(pairsOf([field('A', 'kg'), field('B', 'kg'), field('C', 'kg'), field('D', 'kg')]).size).toBe(0);
  });
});
