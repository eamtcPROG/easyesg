import { describe, expect, it } from 'vitest';
import { PLACE } from '@/features/location/tools/map-view';
import { BALTI_BUILDING, VILLAGE } from '@/test/site-fixture';
import { placeNear, placeOnRecord, registeredFromMatch, siteFromMatch, type PlacedFields } from './address-fill';

const COUNTRIES = [
  { value: 'MD', label: 'Republica Moldova' },
  { value: 'RO', label: 'România' },
];
const EMPTY: PlacedFields = { addressLine1: '', locality: '', postalCode: '', countryCode: 'MD', coordinates: '' };
const IN_BALTI: PlacedFields = {
  addressLine1: 'Strada Independenței 12',
  locality: 'Bălți',
  postalCode: 'MD-3100',
  countryCode: 'MD',
  coordinates: '47.7612, 27.9289',
};

describe('siteFromMatch', () => {
  it('fills the five fields a site has beside its name', () => {
    expect(siteFromMatch({ site: EMPTY, match: BALTI_BUILDING, countries: COUNTRIES })).toEqual(IN_BALTI);
  });

  it('keeps the street of a site whose town alone was chosen, and drops the other town’s postal code', () => {
    expect(siteFromMatch({ site: IN_BALTI, match: VILLAGE, countries: COUNTRIES })).toEqual({
      addressLine1: 'Strada Independenței 12',
      locality: 'Costești',
      postalCode: '',
      countryCode: 'MD',
      coordinates: '46.8681, 28.7683',
    });
  });

  it('takes the match’s country where the record offers it, and leaves the held one where it does not', () => {
    const abroad = { ...BALTI_BUILDING, countryCode: 'RO' as const };
    expect(siteFromMatch({ site: EMPTY, match: abroad, countries: COUNTRIES }).countryCode).toBe('RO');
    expect(siteFromMatch({ site: EMPTY, match: abroad, countries: COUNTRIES.slice(0, 1) }).countryCode).toBe('MD');
  });
});

describe('registeredFromMatch', () => {
  const held = { registeredAddressLine1: 'Strada Gării 8', registeredLocality: 'Orhei', registeredPostalCode: 'MD-3505' };

  it('fills the street, the town and the postal code', () => {
    expect(registeredFromMatch({ held, match: BALTI_BUILDING })).toEqual({
      registeredAddressLine1: 'Strada Independenței 12',
      registeredLocality: 'Bălți',
      registeredPostalCode: 'MD-3100',
    });
  });

  it('keeps the street where a town alone was chosen, and drops the other town’s postal code', () => {
    expect(registeredFromMatch({ held, match: VILLAGE })).toEqual({
      registeredAddressLine1: 'Strada Gării 8',
      registeredLocality: 'Costești',
      registeredPostalCode: '',
    });
  });
});

describe('placeOnRecord', () => {
  it('is the pair typed, and no place yet for anything that is not one', () => {
    expect(placeOnRecord('47.1, 28.1')).toEqual({ kind: PLACE.POINT, point: { latitude: '47.1', longitude: '28.1' } });
    expect(placeOnRecord('')).toEqual({ kind: PLACE.NONE });
    expect(placeOnRecord('lângă gară')).toEqual({ kind: PLACE.NONE });
  });
});

describe('placeNear', () => {
  const at = (coordinates: string, removed = false) => ({ coordinates, removed });
  const point = (latitude: string, longitude: string) => ({ latitude, longitude });

  it('is where the site is, else the nearest of the company’s others in the list', () => {
    const sites = [at('47.1, 28.1'), at(''), at('47.3, 28.3')];
    expect(placeNear({ sites, index: 0 })).toEqual(point('47.1', '28.1'));
    expect(placeNear({ sites, index: 1 })).toEqual(point('47.1', '28.1'));
  });

  it('passes over a removed site and one whose coordinates name no place, and answers nothing where none is left', () => {
    expect(placeNear({ sites: [at('47.1, 28.1', true), at(''), at('47.3, 28.3')], index: 1 })).toEqual(point('47.3', '28.3'));
    expect(placeNear({ sites: [at('lângă gară'), at('')], index: 1 })).toBeNull();
  });
});
