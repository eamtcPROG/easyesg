import { LOCALES } from '@easyesg/i18n';
import { Logger } from '@nestjs/common';
import type { ConfigurationStore } from '@api/infrastructure/configuration/configuration-store.service';
import { readSeedEntries, seedConfigurationStore } from '@api/testing/seed-configuration-store';
import { OrganizationVocabularyService } from './organization-vocabulary.service';

/**
 * The configuration half of FR-14 and FR-15 — **and the part of NFR-9 that a gate can hold**.
 *
 * NFR-9's own verification is a staging demonstration ("a fourth relationship type registered as
 * data"), which no CI job can perform. What *is* checkable here is the property that makes the
 * demonstration possible: the vocabulary is read from the store at request time, so registering a
 * fourth type changes the answer with no code, no schema and no restart. The first test below is
 * that claim, stated as a test rather than as a comment.
 *
 * The store is stubbed at its two read methods rather than constructed, because building a real
 * `ConfigurationStore` needs a `DataSource` — and this suite exists precisely to run without one.
 */
describe('OrganizationVocabularyService (FR-14, FR-15, NFR-9)', () => {
  const build = (entries: { kind: string; scope: string; payload: Record<string, unknown> }[]) => {
    const withRevision = entries.map((entry) => ({ ...entry, revision: 1 }));
    const store = {
      get: (query: { kind: string; scope: string }) =>
        withRevision.find((entry) => entry.kind === query.kind && entry.scope === query.scope),
      list: (query: { kind: string }) =>
        withRevision.filter((entry) => entry.kind === query.kind),
    } as unknown as ConfigurationStore;
    return new OrganizationVocabularyService(store);
  };

  const legalForms = (scope: string, forms: unknown, vsmeMembers?: unknown) => ({
    kind: 'organization_legal_form',
    scope,
    payload: vsmeMembers === undefined ? { forms } : { forms, vsmeMembers },
  });
  const relationshipTypes = (types: unknown) => ({
    kind: 'organization_relationship_type',
    scope: 'global',
    payload: { types },
  });

  beforeAll(() => {
    // The malformed-payload paths log at `error` on purpose. Silenced so an intentional failure
    // does not read as a broken suite.
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterAll(() => jest.restoreAllMocks());

  describe('relationship types (NFR-9)', () => {
    it('admits a fourth type the moment it is registered, with no code change', () => {
      const before = build([relationshipTypes(['direct_sme'])]);
      const after = build([relationshipTypes(['direct_sme', 'advisor'])]);

      // The whole of NFR-9's obligation that code can carry: nothing between these two lines is a
      // migration, a redeploy or an `as const`. It is the same class reading a different payload.
      expect(before.relationshipTypes()).toEqual(['direct_sme']);
      expect(after.relationshipTypes()).toEqual(['direct_sme', 'advisor']);
    });

    it('admits nothing when the vocabulary is unregistered — fail-closed', () => {
      expect(build([]).relationshipTypes()).toEqual([]);
    });

    it('admits nothing when the payload is malformed, rather than spreading a string', () => {
      // `{"types": "direct_sme"}` cast instead of validated would spread into ten single-character
      // types and admit `d` — a wrong answer that looks like a working one.
      expect(build([relationshipTypes('direct_sme')]).relationshipTypes()).toEqual([]);
    });
  });

  describe('legal forms (FR-15)', () => {
    it('answers the forms registered for a country, case-insensitively', () => {
      const service = build([legalForms('md', ['srl', 'sa'])]);

      expect(service.legalFormsFor('MD')).toEqual(['srl', 'sa']);
      expect(service.legalFormsFor('md')).toEqual(['srl', 'sa']);
    });

    it('answers null for a country registering nothing, distinctly from an empty list', () => {
      const service = build([legalForms('md', [])]);

      // §7.2's boundary: null means the platform does not operate there, empty means it does and
      // the configuration is wrong. Collapsing them would make an editing mistake read as a limit.
      expect(service.legalFormsFor('FR')).toBeNull();
      expect(service.legalFormsFor('MD')).toEqual([]);
    });

    it('answers null for a malformed payload, treating the country as unsupported', () => {
      expect(build([legalForms('md', { srl: true })]).legalFormsFor('MD')).toBeNull();
    });

    it('lists every country that registers a readable vocabulary, with its forms', () => {
      const service = build([
        legalForms('ro', ['sa']),
        legalForms('md', ['srl']),
        legalForms('fr', 'sarl'),
      ]);

      // Sorted, so the order S-04 renders its country field in does not depend on the order rows
      // came back in. The malformed one is excluded rather than logged again — offering a country
      // whose vocabulary cannot be read would be a choice that refuses on submit.
      //
      // The forms travel with the scope: returning bare codes sent the caller back through
      // `legalFormsFor` to re-read payloads this filter had already parsed.
      expect(service.registeredLegalForms()).toEqual([
        { countryCode: 'md', legalForms: ['srl'] },
        { countryCode: 'ro', legalForms: ['sa'] },
      ]);
    });

    it('classifies a form into its EFRAG member from the same entry, and null where none is registered (task 91.2)', () => {
      const service = build([
        legalForms('md', ['srl', 'gt'], { srl: 'PrivateLimitedLiabilityUndertakingMember' }),
        legalForms('ro', ['sa']),
      ]);

      expect(service.legalFormMemberFor({ countryCode: 'MD', legalForm: 'srl' })).toBe(
        'PrivateLimitedLiabilityUndertakingMember',
      );
      // A registered form nobody has classified, a country with no map, and a country with nothing
      // registered all answer the same: no default, and the reporter chooses.
      expect(service.legalFormMemberFor({ countryCode: 'md', legalForm: 'gt' })).toBeNull();
      expect(service.legalFormMemberFor({ countryCode: 'ro', legalForm: 'sa' })).toBeNull();
      expect(service.legalFormMemberFor({ countryCode: 'fr', legalForm: 'sarl' })).toBeNull();
    });

    it('serves no member from a malformed map, rather than the entries that happen to parse', () => {
      const service = build([legalForms('md', ['srl', 'sa'], { srl: 'PrivateLimitedLiabilityUndertakingMember', sa: 7 })]);

      expect(service.legalFormMemberFor({ countryCode: 'md', legalForm: 'srl' })).toBeNull();
    });
  });

  describe('activity codes, a revision at a time (FR-17; task 297)', () => {
    const classifier = (revision: string, codes: unknown) => ({ kind: 'nace_code', scope: `md.${revision}`, payload: { codes } });
    const correspondence = (successors: unknown) => ({ kind: 'nace_correspondence', scope: 'md.2_2.1', payload: { successors } });
    const adoption = (payload: Record<string, unknown>) => ({ kind: 'nace_adoption', scope: 'md', payload });
    const of = (code: string, revision = '2') => ({ countryCode: 'MD', code: { revision, code }, revision: '2.1' });

    it('reads each revision’s classifier apart, so a shared code answers its own revision’s name', () => {
      const service = build([
        classifier('2', { '47.91': { ro: 'Prin internet' } }),
        classifier('2.1', { '47.91': { ro: 'Intermediere' }, V: { ro: 'Organizații' } }),
      ]);
      expect(service.naceClassifierFor({ countryCode: 'MD', revision: '2' })).toEqual([{ code: '47.91', labels: { ro: 'Prin internet' } }]);
      expect(service.naceClassifierFor({ countryCode: 'MD', revision: '2.1' })?.map((entry) => entry.code)).toEqual(['47.91', 'V']);
      expect(service.naceCodesFor({ countryCode: 'MD', revision: '2' })?.has('V')).toBe(false);
      expect(service.naceCodesFor({ countryCode: 'MD', revision: '3' })).toBeNull();
    });

    it('answers what a code became, itself in its own revision, and nothing where nothing is recorded', () => {
      const service = build([correspondence({ '56.10': ['56.11', '56.12'] })]);
      expect(service.naceSuccessorsOf(of('56.10'))).toEqual(['56.11', '56.12']);
      expect(service.naceSuccessorsOf(of('56.10', '2.1'))).toEqual(['56.10']);
      expect(service.naceSuccessorsOf(of('99.99'))).toEqual([]);
      expect(build([]).naceSuccessorsOf(of('56.10'))).toEqual([]);
    });

    it('offers no successor from a malformed correspondence, rather than the letters of a string', () => {
      expect(build([correspondence({ '56.10': '56.11' })]).naceSuccessorsOf(of('56.10'))).toEqual([]);
    });

    it('answers no revision where a country adopts none, or the adoption names none', () => {
      expect(build([adoption({ revision: '2.1' })]).naceRevisionFor('MD')).toBe('2.1');
      expect(build([adoption({ revision: 2.1 })]).naceRevisionFor('MD')).toBeNull();
      expect(build([]).naceRevisionFor('MD')).toBeNull();
    });
  });

  describe('Moldova’s classifier, as the release seeds it (task 297)', () => {
    const service = new OrganizationVocabularyService(seedConfigurationStore(readSeedEntries()));
    const at = (instant: string) => jest.useFakeTimers({ now: new Date(instant) });
    afterEach(() => jest.useRealTimers());

    it('changes revision at midnight in Chișinău on 1 January 2027, not at midnight UTC', () => {
      at('2026-12-31T21:59:59.000Z');
      expect(service.naceRevisionFor('MD')).toBe('2');
      at('2026-12-31T22:00:00.000Z');
      expect(service.naceRevisionFor('MD')).toBe('2.1');
    });

    it('names every code of both revisions in every language the platform offers', () => {
      for (const revision of ['2', '2.1']) {
        const entries = service.naceClassifierFor({ countryCode: 'MD', revision }) ?? [];
        expect(entries.length).toBeGreaterThan(900);
        const unnamed = entries.filter((entry) => LOCALES.some((locale) => !entry.labels[locale]?.trim()));
        expect(unnamed).toEqual([]);
      }
    });

    it('says what every Rev. 2 code became, and only in codes Rev. 2.1 holds', () => {
      const later = service.naceCodesFor({ countryCode: 'MD', revision: '2.1' });
      const lost = [...(service.naceCodesFor({ countryCode: 'MD', revision: '2' }) ?? [])].filter((code) => {
        const became = service.naceSuccessorsOf({ countryCode: 'MD', code: { revision: '2', code }, revision: '2.1' });
        return became.length === 0 || became.some((successor) => !later?.has(successor));
      });
      expect(lost).toEqual([]);
    });
  });
});
