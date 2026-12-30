import { DISCLOSURE_STATE } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { BALTI_BUILDING, VILLAGE, siteRow } from '@/test/site-fixture';
import { siteFieldsOf, type SiteFields } from './site-fields';
import { countryCodeOf, writesForMatch, writesForPoint } from './site-fill';
import { TYPED_AXIS } from './typed-axis';

const site = (...row: Parameters<typeof siteRow>): SiteFields => {
  const fields = siteFieldsOf({ axis: TYPED_AXIS.SITE, fields: siteRow(...row) });
  if (fields === null) throw new Error('the fixture is not a site');
  return fields;
};

/** What each write puts in its field, by element — the shape every case below reads. */
const written = (writes: ReturnType<typeof writesForMatch>) =>
  Object.fromEntries(writes.map((write) => [write.elementKey, write.valueText ?? null]));

describe('countryCodeOf', () => {
  it('knows a country by its code, and none by none', () => {
    expect([countryCodeOf('country:MD'), countryCodeOf('')]).toEqual(['MD', '']);
  });
});

/** What choosing an address, and moving the pin, write (task 292). */
describe('writesForMatch', () => {
  it('fills the five fields from a building', () => {
    expect(written(writesForMatch({ site: site(), match: BALTI_BUILDING }))).toEqual({
      AddressOfSite: 'Strada Independenței 12',
      PostalCodeOfSite: 'MD-3100',
      CityOfSite: 'Bălți',
      CountryOfSite: 'country:MD',
      GPSLocationOfSite: '47.7612, 27.9289',
    });
  });

  it('writes nothing where the site already says it', () => {
    const filled = site({
      ADDRESS: 'Strada Independenței 12',
      POSTAL_CODE: 'MD-3100',
      CITY: 'Bălți',
      COUNTRY: 'country:MD',
      COORDINATES: '47.7612, 27.9289',
    });
    expect(writesForMatch({ site: filled, match: BALTI_BUILDING })).toEqual([]);
  });

  it('takes a street without its number as the street', () => {
    const street = { ...BALTI_BUILDING, houseNumber: null };
    expect(written(writesForMatch({ site: site(), match: street })).AddressOfSite).toBe('Strada Independenței');
  });

  it('leaves the address as it was where a town was chosen by itself', () => {
    const writes = written(writesForMatch({ site: site({ ADDRESS: 'Depozitul de la gară' }), match: VILLAGE }));
    expect(writes).not.toHaveProperty('AddressOfSite');
    expect(writes.CityOfSite).toBe('Costești');
  });

  it('empties a postal code the town’s change made wrong, and keeps one the town still has', () => {
    const elsewhere = site({ CITY: 'Bălți', POSTAL_CODE: 'MD-3100' });
    expect(written(writesForMatch({ site: elsewhere, match: VILLAGE })).PostalCodeOfSite).toBeNull();

    const same = site({ CITY: ' costești ', POSTAL_CODE: 'MD-6813' });
    expect(written(writesForMatch({ site: same, match: VILLAGE }))).not.toHaveProperty('PostalCodeOfSite');
  });

  it('writes no country the standard does not offer', () => {
    const abroad = { ...BALTI_BUILDING, countryCode: 'UA' };
    expect(written(writesForMatch({ site: site(), match: abroad }))).not.toHaveProperty('CountryOfSite');
  });

  it('answers a field declared not available, since an address was chosen for it', () => {
    const declared = site({}, { state: DISCLOSURE_STATE.NOT_AVAILABLE, notAvailableReason: 'Contractul nu îl numește' });
    const city = writesForMatch({ site: declared, match: BALTI_BUILDING }).find((write) => write.elementKey === 'CityOfSite');
    expect(city).toMatchObject({ valueText: 'Bălți', state: 'ok' });
    expect(city).not.toHaveProperty('notAvailableReason');
  });

  it('writes to the row it was chosen for', () => {
    const second = site({}, { ordinal: 1 });
    expect(writesForMatch({ site: second, match: BALTI_BUILDING }).every((write) => write.ordinal === 1)).toBe(true);
  });
});

describe('writesForPoint', () => {
  it('writes the coordinates alone', () => {
    const writes = writesForPoint({ site: site({ CITY: 'Bălți' }), point: { latitude: '47.761350', longitude: '27.929000' } });
    expect(written(writes)).toEqual({ GPSLocationOfSite: '47.76135, 27.929' });
  });

  it('writes nothing where the pin came back to where it stood', () => {
    const held = site({ COORDINATES: '47.761200, 27.928900' });
    expect(writesForPoint({ site: held, point: { latitude: '47.761200', longitude: '27.928900' } })).toEqual([]);
  });
});
