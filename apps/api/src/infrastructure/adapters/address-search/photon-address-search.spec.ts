import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { ADDRESS_KIND } from '@api/contracts/address-search.port';
import { PhotonAddressSearch } from './photon-address-search';

/**
 * What the search is asked and how its answer is read (task 292), against a stand-in that keeps the request and answers
 * what it is given — so each shape the map data comes in is a case here, and the real search is the e2e suite's, against
 * the test stack's.
 */
describe('PhotonAddressSearch', () => {
  let server: Server;
  let asked: URL[];
  let answer: { status: number; body: unknown; afterMs?: number };

  beforeEach(async () => {
    asked = [];
    answer = { status: 200, body: { features: [] } };
    server = createServer((request, response) => {
      asked.push(new URL(request.url ?? '/', 'http://photon'));
      setTimeout(() => {
        response.writeHead(answer.status, { 'content-type': 'application/json' }).end(JSON.stringify(answer.body));
      }, answer.afterMs ?? 0);
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  });

  afterEach(() => new Promise<void>((resolve) => server.close(() => resolve())));

  const search = (timeoutMs = 2000) =>
    new PhotonAddressSearch({ url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, timeoutMs });

  const feature = (properties: Record<string, unknown>, coordinates = [27.9267217, 47.7606332]) => ({
    type: 'Feature',
    properties: { countrycode: 'MD', osm_key: 'building', osm_value: 'yes', ...properties },
    geometry: { type: 'Point', coordinates },
  });

  const answers = (...features: readonly unknown[]) => {
    answer = { status: 200, body: { type: 'FeatureCollection', features } };
  };

  it('asks in Romanian for addresses and settlements, and for nothing else on the map', async () => {
    await search().find({ text: 'Strada Independenței 12', near: null });

    const [{ pathname, searchParams }] = asked;
    expect(pathname).toBe('/api');
    expect(searchParams.get('q')).toBe('Strada Independenței 12');
    expect(searchParams.get('lang')).toBe('ro');
    expect(searchParams.getAll('layer')).toEqual(['house', 'street', 'locality', 'district', 'city']);
    expect(searchParams.has('lat')).toBe(false);
  });

  it('says where the member’s other site is', async () => {
    await search().find({ text: 'Independenței 12', near: { latitude: 47.76, longitude: 27.93 } });

    const [{ searchParams }] = asked;
    expect(searchParams.get('lat')).toBe('47.76');
    expect(searchParams.get('lon')).toBe('27.93');
  });

  it('reads a building', async () => {
    answers(
      feature({
        type: 'house',
        housenumber: '12',
        street: 'Strada Independenței',
        locality: 'Rândunica',
        district: 'Centru',
        city: 'Bălți',
        postcode: 'MD-3100',
      }),
    );
    await expect(search().find({ text: 'x', near: null })).resolves.toEqual([
      {
        kind: ADDRESS_KIND.HOUSE,
        street: 'Strada Independenței',
        houseNumber: '12',
        settlement: 'Bălți',
        district: null,
        postalCode: 'MD-3100',
        countryCode: 'MD',
        point: { latitude: 47.7606332, longitude: 27.9267217 },
      },
    ]);
  });

  it('reads a street, and the district around its village', async () => {
    answers(feature({ type: 'street', name: 'Strada Ștefan cel Mare', city: 'Costești', county: 'Raionul Ialoveni' }));

    const [street] = await search().find({ text: 'x', near: null });
    expect(street).toMatchObject({
      kind: ADDRESS_KIND.STREET,
      street: 'Strada Ștefan cel Mare',
      houseNumber: null,
      settlement: 'Costești',
      district: 'Raionul Ialoveni',
      postalCode: null,
    });
  });

  it('reads a village as itself, whichever layer the map data files it under', async () => {
    answers(
      feature({ type: 'district', osm_key: 'place', osm_value: 'village', name: 'Tocuz', city: 'Tocuz', county: 'Raionul Căușeni' }),
    );
    const [village] = await search().find({ text: 'x', near: null });
    expect(village).toMatchObject({ kind: ADDRESS_KIND.SETTLEMENT, street: null, settlement: 'Tocuz' });
  });

  it('names a town by its name alone, without the word for municipality', async () => {
    answers(
      feature({ type: 'house', housenumber: '21', street: 'Strada Uzinelor', city: 'Municipiul Chișinău' }),
      feature({ type: 'city', osm_key: 'place', osm_value: 'city', name: 'Municipiul Bălți' }),
    );
    const found = await search().find({ text: 'x', near: null });
    expect(found.map(({ settlement }) => settlement)).toEqual(['Chișinău', 'Bălți']);
  });

  it.each([
    ['a building with no street, which is no address', { type: 'house', name: 'Primăria', city: 'Tocuz' }],
    ['a building with no number', { type: 'house', name: 'Farmacia', street: 'Strada Independenței', city: 'Bălți' }],
    ['a street in no settlement', { type: 'street', name: 'M5' }],
    ['a quarter of a town', { type: 'locality', osm_key: 'place', osm_value: 'neighbourhood', name: 'Rândunica', city: 'Bălți' }],
  ])('leaves out %s', async (_, properties) => {
    answers(feature(properties));
    await expect(search().find({ text: 'x', near: null })).resolves.toEqual([]);
  });

  it('rejects where the search answers an error', async () => {
    answer = { status: 500, body: {} };
    await expect(search().find({ text: 'x', near: null })).rejects.toThrow();
  });

  it('gives up on a search that does not answer in time', async () => {
    answer = { status: 200, body: { features: [] }, afterMs: 300 };
    await expect(search(50).find({ text: 'x', near: null })).rejects.toThrow();
  });

  it('rejects where the deployment has no search', async () => {
    await expect(new PhotonAddressSearch({ url: null, timeoutMs: 50 }).find({ text: 'x', near: null })).rejects.toThrow();
  });
});
