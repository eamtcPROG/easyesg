import { describe, expect, it } from 'vitest';
import { BALTI_BUILDING, VILLAGE } from '@/test/site-fixture';
import { addressLine, addressPlace, addressTitle } from './address-words';

const MOLDOVA = 'Republica Moldova';

/** How an address the search answered reads: two lines in the list, one line in a field (task 292). */
describe('an address in words', () => {
  it('is the street and number over the town, the postal code and the country', () => {
    expect(addressTitle(BALTI_BUILDING)).toBe('Strada Independenței 12');
    expect(addressPlace({ match: BALTI_BUILDING, country: MOLDOVA })).toBe('Bălți, MD-3100, Republica Moldova');
  });

  it('names the district of a village, which two villages of one name need', () => {
    const street = { ...VILLAGE, kind: 'street' as const, street: 'Strada Ștefan cel Mare' };
    expect(addressPlace({ match: street, country: MOLDOVA })).toBe('Costești, Raionul Ialoveni, Republica Moldova');
  });

  it('is the village itself over where it is, where the village was the match', () => {
    expect(addressTitle(VILLAGE)).toBe('Costești');
    expect(addressPlace({ match: VILLAGE, country: MOLDOVA })).toBe('Raionul Ialoveni, Republica Moldova');
  });

  it('says a district that is the town once', () => {
    expect(addressPlace({ match: { ...BALTI_BUILDING, district: 'Bălți' }, country: MOLDOVA })).toBe(
      'Bălți, MD-3100, Republica Moldova',
    );
  });

  it('is one line for a field that holds the whole address', () => {
    expect(addressLine({ match: BALTI_BUILDING, country: MOLDOVA })).toBe(
      'Strada Independenței 12, Bălți, MD-3100, Republica Moldova',
    );
  });
});
