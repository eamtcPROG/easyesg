import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { LOCALES } from '@easyesg/i18n';
import { SITE_COUNTRY_CODES } from '@easyesg/validation';
import { initialiseCatalogue } from '@api/app/messages/catalogue';
import { CountryNamesService } from './country-names.service';

/**
 * Task 260 (§12.5.6's task-260 row (2)): the api names a country from the catalogue the browser names it from, in the
 * reader's language — and says when it cannot, so a reader prints the code as a code rather than a key.
 */
describe('CountryNamesService', () => {
  beforeAll(() => initialiseCatalogue());

  it('names Moldova as S-04 and S-13 do, in each locale', () => {
    const names = new CountryNamesService();
    expect(LOCALES.map((locale) => names.nameOf({ locale, code: 'MD' }))).toEqual([
      'Republica Moldova',
      'Republic of Moldova',
      'Республика Молдова',
    ]);
  });

  it('names every country a site may be in, in every locale (task 316)', () => {
    const names = new CountryNamesService();
    for (const code of SITE_COUNTRY_CODES) {
      for (const locale of LOCALES) expect([code, locale, names.nameOf({ locale, code })]).toEqual([code, locale, expect.any(String)]);
    }
  });

  it('lets a site be in every country an organization may be founded in (task 316)', () => {
    const seeded = readdirSync(resolve(__dirname, '../../../../../../../config/seed')).flatMap(
      (name) => /^organization-legal-form\.([a-z]{2})\.json$/.exec(name)?.[1]?.toUpperCase() ?? [],
    );
    expect(seeded).toContain('MD');
    expect(SITE_COUNTRY_CODES).toEqual(expect.arrayContaining(seeded));
  });

  it('answers null for a country the catalogue does not word', () => {
    expect(new CountryNamesService().nameOf({ locale: 'ro', code: 'BG' })).toBeNull();
  });
});
