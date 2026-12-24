import {
  ADDRESS_KIND,
  type AddressCandidate,
  type AddressQuery,
  type AddressSearch,
} from '@api/contracts/address-search.port';
import { AddressSearchUnavailableError } from '../errors/location.errors';
import { SearchAddresses } from './search-addresses.use-case';

const house = (over: Partial<AddressCandidate> = {}): AddressCandidate => ({
  kind: ADDRESS_KIND.HOUSE,
  street: 'Strada Decebal',
  houseNumber: '13',
  settlement: 'Bălți',
  district: null,
  postalCode: 'MD-3100',
  countryCode: 'MD',
  point: { latitude: 47.76, longitude: 27.92 },
  ...over,
});

/** The search as a table of what each spelling finds; a spelling it does not hold finds nothing. */
class SearchByText implements AddressSearch {
  readonly asked: AddressQuery[] = [];

  constructor(private readonly held: Readonly<Record<string, readonly AddressCandidate[]>>) {}

  find(query: AddressQuery): Promise<readonly AddressCandidate[]> {
    this.asked.push(query);
    return Promise.resolve(this.held[query.text] ?? []);
  }
}

describe('SearchAddresses', () => {
  it('asks once for an address typed in Romanian, near the member’s other site', async () => {
    const near = { latitude: 47.7, longitude: 27.9 };
    const search = new SearchByText({ 'Decebal 13': [house()] });

    await expect(new SearchAddresses(search).execute({ text: 'Decebal 13', near })).resolves.toEqual([house()]);
    expect(search.asked).toEqual([{ text: 'Decebal 13', near }]);
  });

  it('asks for one typed in Russian as it is and in Romanian, and offers what either finds', async () => {
    const search = new SearchByText({
      'Дечебал 13 Бельцы': [house({ settlement: 'Soroca' })],
      'decebal 13 balti': [house()],
    });

    const found = await new SearchAddresses(search).execute({ text: 'Дечебал 13 Бельцы', near: null });
    expect(found.map(({ settlement }) => settlement)).toEqual(['Bălți', 'Soroca']);
  });

  it('offers six at most', async () => {
    const search = new SearchByText({ Decebal: Array.from({ length: 9 }, (_, index) => house({ houseNumber: String(index + 1) })) });
    await expect(new SearchAddresses(search).execute({ text: 'Decebal', near: null })).resolves.toHaveLength(6);
  });

  it('says the search is unavailable where it cannot be asked, and not why', async () => {
    const down: AddressSearch = { find: () => Promise.reject(new Error('connect ECONNREFUSED')) };
    await expect(new SearchAddresses(down).execute({ text: 'Decebal', near: null })).rejects.toBeInstanceOf(
      AddressSearchUnavailableError,
    );
  });
});
