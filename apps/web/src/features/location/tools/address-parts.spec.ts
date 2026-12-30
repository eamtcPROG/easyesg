import { describe, expect, it } from 'vitest';
import { BALTI_BUILDING, VILLAGE } from '@/test/site-fixture';
import { addressParts } from './address-parts';

describe('addressParts', () => {
  it('names the street with its number, the town and the postal code', () => {
    expect(addressParts({ match: BALTI_BUILDING, heldTown: '' })).toEqual({
      street: 'Strada Independenței 12',
      town: 'Bălți',
      postalCode: 'MD-3100',
    });
  });

  it('says nothing of the street for a town chosen by itself', () => {
    expect(addressParts({ match: VILLAGE, heldTown: '' }).street).toBeNull();
  });

  it('empties a postal code held for another town, and says nothing of one held for the same', () => {
    expect(addressParts({ match: VILLAGE, heldTown: 'Bălți' }).postalCode).toBe('');
    // However the town was typed: without its marks, or in capitals.
    expect(addressParts({ match: VILLAGE, heldTown: 'COSTESTI' }).postalCode).toBeNull();
  });
});
