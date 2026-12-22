import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { ADDRESS_SEARCH } from '../src/contracts/address-search.port';
import { MAP_TILES } from '../src/contracts/map-tiles.port';
import { PhotonAddressSearch } from '../src/infrastructure/adapters/address-search/photon-address-search';
import { PmtilesMapTiles } from '../src/infrastructure/adapters/map-tiles/pmtiles-map-tiles';
import { configureHttpApp } from '../src/main.http';
import { MEMBERSHIP_ROLE } from '../src/modules/identity/membership/models/membership.model';
import { asOrganization, connectAs } from './support/database';
import { cleanupSignedInAccounts, signInFreshAccount, type SignedInAccount } from './support/signed-in-account';

const ORG = '01930000-0000-7000-8000-000000000292';
const EMAILS = { editor: 'rc@location.test', viewer: 'vo@location.test' };

interface Match {
  kind: string;
  street: string | null;
  houseNumber: string | null;
  settlement: string;
  countryCode: string;
  latitude: string;
  longitude: string;
}

/**
 * Task 292 over HTTP: an address found by the test stack's own search over the committed cut of Bălți, Chișinău,
 * Costești and Iași, and the committed map of Bălți's centre. What is matched to what is the domain's specs'; this is
 * the routes, the real search answering them, and what a caller is told when it or the map is missing.
 */
describe('finding and placing a site (task 292)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let worker: DataSource;
  let editor: SignedInAccount;
  let viewer: SignedInAccount;

  const http = () => request(app.getHttpServer());
  const search = (query: unknown, as: SignedInAccount = editor, near?: unknown) =>
    http().post('/api/v1/addresses/search').set(as.authorization).send({ query, near });
  const found = async (query: string, near?: unknown): Promise<Match[]> =>
    ((await search(query, editor, near).expect(200)).body as { objects: Match[] }).objects;
  const problemType = (body: unknown): string => (body as { type: string }).type;

  const removeFixtures = async (): Promise<void> => {
    await asOrganization(owner, ORG, (statement) => statement(`DELETE FROM core.organization WHERE id = $1`, [ORG]));
    await owner.query(`DELETE FROM identity.account WHERE email = ANY($1)`, [Object.values(EMAILS)]);
  };

  const boot = async (): Promise<NestExpressApplication> => {
    @Module({ imports: [AppModule] })
    class TestAppModule {}
    const booted = await NestFactory.create<NestExpressApplication>(TestAppModule, { logger: false });
    configureHttpApp(booted);
    await booted.init();
    return booted;
  };

  beforeAll(async () => {
    await initialiseCatalogue();
    app = await boot();
    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-location-owner');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-location-worker');
    await removeFixtures();
    await asOrganization(owner, null, (statement) =>
      statement(`INSERT INTO core.organization (id, name, country_code) VALUES ($1, 'Brutăria Hartă SRL', 'MD')`, [ORG]));
    const server = app.getHttpServer();
    editor = await signInFreshAccount({ server, worker, email: EMAILS.editor });
    viewer = await signInFreshAccount({ server, worker, email: EMAILS.viewer });
    for (const [account, role] of [
      [editor, MEMBERSHIP_ROLE.EDITOR],
      [viewer, MEMBERSHIP_ROLE.VIEWER],
    ] as const) {
      await asOrganization(owner, ORG, (statement) =>
        statement(`INSERT INTO identity.membership (account_id, organization_id, role) VALUES ($1,$2,$3)`, [
          account.accountId,
          ORG,
          role,
        ]));
    }
  });

  afterAll(async () => {
    await removeFixtures();
    await cleanupSignedInAccounts({ owner });
    await app.close();
    await owner.destroy();
    await worker.destroy();
  });

  it('finds a building by its street, number and town, its parts apart', async () => {
    const [first] = await found('Strada Independenței 12, Bălți');
    expect(first).toMatchObject({
      kind: 'house',
      street: 'Strada Independenței',
      houseNumber: '12',
      settlement: 'Bălți',
      countryCode: 'MD',
    });
    expect(first?.latitude).toMatch(/^47\.\d{6}$/u);
    expect(first?.longitude).toMatch(/^27\.\d{6}$/u);
  });

  it('finds the same building typed in Russian, by the street’s Romanian name', async () => {
    const [romanian] = await found('Strada Independenței 12, Bălți');
    const [russian] = await found('улица Индепенденцей 12, Бельцы');
    expect(russian).toEqual(romanian);
  });

  it('prefers the town nearer the report’s other site where none is typed', async () => {
    const [first] = await found('Strada Alexandr Pușkin', { latitude: '47.761200', longitude: '27.928900' });
    expect(first).toMatchObject({ street: 'Strada Alexandr Pușkin', settlement: 'Bălți' });
  });

  it('finds an address in Romania', async () => {
    const [first] = await found('Bulevardul Alexandru Lăpușneanu, Iași');
    expect(first).toMatchObject({ settlement: 'Iași', countryCode: 'RO' });
  });

  it('answers an empty list where nothing is found', async () => {
    await expect(found('zzqx vvkq')).resolves.toEqual([]);
  });

  it('refuses a text too short or too long, and a point off the map', async () => {
    await search(' a ').expect(400);
    await search('a'.repeat(201)).expect(400);
    await search(undefined).expect(400);
    await search('Bălți', editor, { latitude: '91', longitude: '27.9' }).expect(400);
    await search('Bălți', editor, null).expect(400);
  });

  it('says what the map covers and serves its tiles, as bytes the browser may keep', async () => {
    const extent = ((await http().get('/api/v1/map').set(editor.authorization).expect(200)).body as { object: unknown }).object;
    expect(extent).toMatchObject({ west: 27.915, north: 47.77, minZoom: 0, maxZoom: 15 });

    const tile = await http().get('/api/v1/map/tiles/15/18925/11423').set(editor.authorization).buffer().expect(200);
    expect(tile.headers['content-type']).toContain('application/vnd.mapbox-vector-tile');
    expect(tile.headers['cache-control']).toBe('private, max-age=86400');

    const blank = await http().get('/api/v1/map/tiles/15/0/0').set(editor.authorization).expect(204);
    expect(blank.headers['cache-control']).toBe('private, max-age=86400');
    await http().get('/api/v1/map/tiles/15/x/0').set(editor.authorization).expect(400);
  });

  it('is for whoever may write the report', async () => {
    await search('Bălți', viewer).expect(403);
    await http().get('/api/v1/map').set(viewer.authorization).expect(403);
    await http().post('/api/v1/addresses/search').send({ query: 'Bălți' }).expect(401);
  });

  it('says each is unavailable where the deployment has neither, and touches nothing else', async () => {
    const held = [
      app.get<PhotonAddressSearch>(ADDRESS_SEARCH, { strict: false }),
      app.get<PmtilesMapTiles>(MAP_TILES, { strict: false }),
    ] as const;
    const absentSearch = new PhotonAddressSearch({ url: null, timeoutMs: 100 });
    const absentMap = new PmtilesMapTiles({ file: null });
    jest.spyOn(held[0], 'find').mockImplementation((query) => absentSearch.find(query));
    jest.spyOn(held[1], 'extent').mockImplementation(() => absentMap.extent());
    jest.spyOn(held[1], 'tile').mockImplementation((address) => absentMap.tile(address));
    try {
      const refused = await search('Strada Independenței 12, Bălți').expect(503);
      expect(problemType(refused.body)).toContain('address-search-unavailable');
      expect(JSON.stringify(refused.body)).not.toContain('Independenței');
      expect(problemType((await http().get('/api/v1/map').set(editor.authorization).expect(503)).body)).toContain('map-unavailable');
      const tile = await http().get('/api/v1/map/tiles/0/0/0').set(editor.authorization).expect(503);
      expect(problemType(tile.body)).toContain('map-unavailable');
      expect(tile.headers['cache-control']).toBeUndefined();
    } finally {
      jest.restoreAllMocks();
    }
  });
});
