import { LOCALES } from '@easyesg/i18n';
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

  it('answers null for a country the catalogue does not word', () => {
    expect(new CountryNamesService().nameOf({ locale: 'ro', code: 'RO' })).toBeNull();
  });
});
