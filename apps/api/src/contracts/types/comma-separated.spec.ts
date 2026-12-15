import { commaSeparatedKeys } from './comma-separated';

describe('commaSeparatedKeys', () => {
  it('trims each key, drops a blank one and keeps the order given', () => {
    expect(commaSeparatedKeys({ raw: ' B3 ,,C1, ', max: 20 })).toEqual(['B3', 'C1']);
  });

  it('cuts the list at its bound rather than refusing it, and keeps it whole where none is given', () => {
    expect(commaSeparatedKeys({ raw: 'a,b,c,d', max: 2 })).toEqual(['a', 'b']);
    expect(commaSeparatedKeys({ raw: 'a,b,c,d' })).toEqual(['a', 'b', 'c', 'd']);
  });

  it('reads anything but one string, or a blank one, as no keys', () => {
    expect(commaSeparatedKeys({ raw: '', max: 20 })).toEqual([]);
    expect(commaSeparatedKeys({ raw: undefined, max: 20 })).toEqual([]);
    expect(commaSeparatedKeys({ raw: ['a', 'b'], max: 20 })).toEqual([]);
  });
});
