import { LOCALES } from '@easyesg/i18n';
import { describe, expect, it } from 'vitest';
import { offeredLocalesFromHeader, offeredLocalesToHeader } from './offered-locales-header';

describe('the offer on the request', () => {
  it('arrives as it was sent', () => {
    expect(offeredLocalesFromHeader(offeredLocalesToHeader(['ro', 'en']))).toEqual(['ro', 'en']);
    expect(offeredLocalesFromHeader(offeredLocalesToHeader(LOCALES))).toEqual(LOCALES);
  });

  it('is every built locale where the proxy stamped none', () => {
    expect(offeredLocalesFromHeader(null)).toEqual(LOCALES);
  });

  it('is every built locale where what arrived cannot be an offer', () => {
    expect(offeredLocalesFromHeader('')).toEqual(LOCALES);
    expect(offeredLocalesFromHeader('en')).toEqual(LOCALES);
  });

  it('names no locale this build has no catalogue for', () => {
    expect(offeredLocalesFromHeader('ro,de')).toEqual(['ro']);
  });
});
