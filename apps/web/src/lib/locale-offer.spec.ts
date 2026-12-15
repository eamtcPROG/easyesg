import { LOCALES } from '@easyesg/i18n';
import { describe, expect, it } from 'vitest';
import { readLocaleOffer } from './locale-offer';

describe('readLocaleOffer', () => {
  it('answers the offered locales in the build registry’s order', () => {
    expect(readLocaleOffer({ locales: ['ru', 'ro'] })).toEqual(['ro', 'ru']);
    expect(readLocaleOffer({ locales: [...LOCALES] })).toEqual(LOCALES);
  });

  it('leaves out a code this build has no catalogue for', () => {
    expect(readLocaleOffer({ locales: ['ro', 'de'] })).toEqual(['ro']);
  });

  it('cannot read an offer without the source locale, which the api always offers', () => {
    expect(readLocaleOffer({ locales: ['en'] })).toBeNull();
    expect(readLocaleOffer({ locales: [] })).toBeNull();
  });

  it('cannot read anything that is not a list of codes', () => {
    expect(readLocaleOffer(null)).toBeNull();
    expect(readLocaleOffer({})).toBeNull();
    expect(readLocaleOffer({ locales: 'ro' })).toBeNull();
    expect(readLocaleOffer({ locales: ['ro', 1] })).toBeNull();
  });
});
