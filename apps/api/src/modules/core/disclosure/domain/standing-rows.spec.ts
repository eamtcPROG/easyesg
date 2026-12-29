import { standingOrdinals } from './standing-rows';

/** Task 313: which rows of a typed axis stand — what a reporter removed, or emptied, is a row no more. */
const NOTHING = { stored: [], given: new Map<string, number>() };

describe('standingOrdinals', () => {
  it('stands a row wherever an answer on the axis is held', () => {
    const rows = standingOrdinals({
      ...NOTHING,
      stored: [
        { elementKey: 'AddressOfSite', ordinal: 0, answered: true },
        { elementKey: 'CityOfSite', ordinal: 2, answered: true },
      ],
    });

    expect([...rows]).toEqual([0, 2]);
  });

  it('stands no row for one whose every field was emptied', () => {
    const rows = standingOrdinals({
      ...NOTHING,
      stored: [
        { elementKey: 'AddressOfSite', ordinal: 0, answered: true },
        { elementKey: 'CityOfSite', ordinal: 1, answered: false },
      ],
    });

    expect([...rows]).toEqual([0]);
  });

  it('stands each row the company record gives, before anyone answers it', () => {
    const rows = standingOrdinals({ ...NOTHING, given: new Map([['AddressOfSite', 2]]) });

    expect([...rows]).toEqual([0, 1]);
  });

  it('keeps a row of the record’s while any field the record gives has nothing stored', () => {
    const rows = standingOrdinals({
      stored: [
        { elementKey: 'AddressOfSite', ordinal: 0, answered: false },
        { elementKey: 'AreaOfSite', ordinal: 0, answered: false },
      ],
      given: new Map([
        ['AddressOfSite', 1],
        ['CityOfSite', 1],
      ]),
    });

    expect([...rows]).toEqual([0]);
  });

  it('stands no row of the record’s once nothing is stored over every field it gives', () => {
    const rows = standingOrdinals({
      stored: [
        { elementKey: 'AddressOfSite', ordinal: 0, answered: false },
        { elementKey: 'CityOfSite', ordinal: 0, answered: false },
      ],
      given: new Map([
        ['AddressOfSite', 2],
        ['CityOfSite', 2],
      ]),
    });

    expect([...rows]).toEqual([1]);
  });

  it('keeps an emptied row something else still belongs to, and answers in order', () => {
    const rows = standingOrdinals({
      stored: [{ elementKey: 'CityOfSite', ordinal: 3, answered: true }],
      given: new Map(),
      kept: [1],
    });

    expect([...rows]).toEqual([1, 3]);
  });
});
