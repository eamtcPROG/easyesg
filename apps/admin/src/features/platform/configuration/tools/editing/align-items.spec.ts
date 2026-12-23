import { describe, expect, it } from 'vitest';
import { alignItems } from './align-items';

interface Rule {
  readonly about: string;
  readonly limit: number;
}
const base = [
  { id: 'a', value: { about: 'pay', limit: 50 } },
  { id: 'b', value: { about: 'pay', limit: 150 } },
  { id: 'c', value: { about: 'water', limit: 1 } },
];
const ids = (values: readonly Rule[]) =>
  alignItems({
    base,
    values,
    same: (one, other) => one.about === other.about && one.limit === other.limit,
    subject: (rule) => rule.about,
  }).map((item) => item.id);

describe('a drafted row beside the one it was', () => {
  it('keeps the name of the one that says the same, whatever the order', () => {
    expect(ids([base[2].value, base[1].value, base[0].value])).toEqual(['c', 'b', 'a']);
  });

  it('gives a changed row the name its unchanged neighbour does not need', () => {
    expect(ids([{ about: 'pay', limit: 200 }, { about: 'pay', limit: 50 }])).toEqual(['b', 'a']);
  });

  it('names what matches nothing anew', () => {
    expect(ids([{ about: 'waste', limit: 1 }, { about: 'water', limit: 2 }, { about: 'water', limit: 3 }])).toEqual([
      'drafted-0',
      'c',
      'drafted-2',
    ]);
  });
});
