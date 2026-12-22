import { ADDRESS_KIND, type AddressCandidate } from '@api/contracts/address-search.port';
import { inOrder } from './address-order';

const house = (over: Partial<AddressCandidate> = {}): AddressCandidate => ({
  kind: ADDRESS_KIND.HOUSE,
  street: 'Strada Independenței',
  houseNumber: '12',
  settlement: 'Bălți',
  district: null,
  postalCode: 'MD-3100',
  countryCode: 'MD',
  point: { latitude: 47.76, longitude: 27.92 },
  ...over,
});

const settlements = (candidates: readonly AddressCandidate[]) => candidates.map(({ settlement }) => settlement);

describe('the order addresses are offered in', () => {
  it('puts the town that was typed before every other', () => {
    const found = inOrder({
      typed: 'Independenței 12 balti',
      found: [[house({ settlement: 'Soroca' }), house({ settlement: 'Cahul' }), house()]],
    });
    expect(settlements(found)).toEqual(['Bălți', 'Soroca', 'Cahul']);
  });

  it('reads a town of two words only where both were typed', () => {
    const found = inOrder({
      typed: 'Independenței 12 Vadul lui Isac',
      found: [[house({ settlement: 'Vadul lui Vodă' }), house({ settlement: 'Vadul lui Isac' })]],
    });
    expect(settlements(found)).toEqual(['Vadul lui Isac', 'Vadul lui Vodă']);
  });

  it('puts the number that was typed before the street alone, and the street alone before another number', () => {
    const street = house({ kind: ADDRESS_KIND.STREET, houseNumber: null });
    const found = inOrder({
      typed: 'Independenței 12, Bălți',
      found: [[house({ houseNumber: '14' }), street, house({ houseNumber: '12/A' }), house()]],
    });
    expect(found.map(({ houseNumber }) => houseNumber)).toEqual(['12', '12/A', null, '14']);
  });

  it('does not take 120 for 12', () => {
    const street = house({ kind: ADDRESS_KIND.STREET, houseNumber: null });
    const found = inOrder({ typed: 'Independenței 12 Bălți', found: [[house({ houseNumber: '120' }), street]] });
    expect(found.map(({ houseNumber }) => houseNumber)).toEqual([null, '120']);
  });

  it('does not take a number in the street’s own name for the building’s', () => {
    const on = (houseNumber: string) => house({ street: 'Strada 31 August', houseNumber });
    const found = inOrder({ typed: 'Strada 31 August 25 Bălți', found: [[on('31'), on('25')]] });
    expect(found.map(({ houseNumber }) => houseNumber)).toEqual(['25', '31']);
  });

  it('offers an address held twice once', () => {
    const found = inOrder({
      typed: 'Independenței 12 Bălți',
      found: [[house(), house({ postalCode: 'MD-3121' })], [house()]],
    });
    expect(found).toEqual([house()]);
  });

  it('keeps two villages of one name apart by their district', () => {
    const found = inOrder({
      typed: 'Independenței 12 Costești',
      found: [[house({ settlement: 'Costești', district: 'Raionul Ialoveni' }), house({ settlement: 'Costești', district: 'Raionul Rîșcani' })]],
    });
    expect(found).toHaveLength(2);
  });

  it('puts Moldova first where nothing else tells two apart', () => {
    const found = inOrder({
      typed: 'Costești',
      found: [
        [
          house({ kind: ADDRESS_KIND.SETTLEMENT, street: null, houseNumber: null, settlement: 'Costești', district: 'Argeș', countryCode: 'RO' }),
          house({ kind: ADDRESS_KIND.SETTLEMENT, street: null, houseNumber: null, settlement: 'Costești', district: 'Raionul Ialoveni' }),
        ],
      ],
    });
    expect(found.map(({ countryCode }) => countryCode)).toEqual(['MD', 'RO']);
  });

  it('otherwise keeps the order the search answered in', () => {
    const found = inOrder({ typed: 'Independenței 12', found: [[house({ settlement: 'Soroca' }), house({ settlement: 'Cahul' })]] });
    expect(settlements(found)).toEqual(['Soroca', 'Cahul']);
  });
});
