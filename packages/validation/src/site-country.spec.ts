import { describe, expect, it } from 'vitest';
import { SITE_COUNTRY_CODES } from './site-country';

describe('SITE_COUNTRY_CODES (task 316)', () => {
  it('is Moldova and Romania, each once and as ISO 3166 writes it', () => {
    expect(SITE_COUNTRY_CODES).toEqual(['MD', 'RO']);
  });
});
