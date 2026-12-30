import type { Locale } from '@easyesg/i18n';
import { DISCLOSURE_KIND, isChoiceKind } from '@easyesg/vsme';
import { ENUMERATION_TAXONOMY, type TaxonomyEnumeration } from '@api/contracts/taxonomy-registry.port';
import { TAXONOMY_STANDARD } from '@api/modules/platform/taxonomy/constants/taxonomy.constants';
import { TaxonomyRegistryService } from '@api/modules/platform/taxonomy/services/taxonomy-registry.service';
import { readSeedEntries, seedConfigurationStore } from '@api/testing/seed-configuration-store';
import type { NaceCode } from '@api/modules/core/organization/interfaces/organization-vocabulary.interface';
import { admittedMembers } from '../domain/admitted-members';
import { qualifiedDomainOf } from '../domain/qualified-domain';
import { OfferedMembersService } from '../services/offered-members.service';
import { aLabel, aMember, anElement, anEnumeration } from '../testing/step-read.fakes';
import { OptionResolver, type OptionVocabulary } from './option-resolver';

/**
 * Task 133.2: the answers a choice field offers, from each of the three sources — over a registry that answers
 * enumerations and records each time it is asked, and a vocabulary that answers the one read the options make.
 */
const LEGAL_FORMS = anEnumeration({
  key: 'vsme:ListOfUndertakingsLegalFormsMember',
  taxonomy: ENUMERATION_TAXONOMY.VSME,
  members: [aMember({ key: 'CooperativeMember' }), aMember({ key: 'PartnershipMember' })],
});
const NACE = anEnumeration({
  key: 'nace:NACE_AllEconomicActivitiesNAMember',
  taxonomy: ENUMERATION_TAXONOMY.NACE,
  revision: '2.1',
  members: [
    aMember({ key: 'NACE_C1071', code: '10.71', labels: { en: 'Manufacture of bread' } }),
    aMember({
      key: 'NACE_G4711',
      code: '47.11',
      labels: { en: 'Retail sale in non-specialised stores', ru: 'Розничная торговля' },
    }),
    aMember({ key: 'NACE_U', code: null, labels: { en: 'Extraterritorial organisations' } }),
    aMember({ key: 'NACE_X', code: null, labels: {} }),
  ],
});
const COUNTRIES = anEnumeration({ key: 'country:CountryMember', taxonomy: ENUMERATION_TAXONOMY.COUNTRY });

class RecordingEnumerations {
  readonly asked: string[] = [];

  constructor(private readonly nace: TaxonomyEnumeration = NACE) {}

  enumeration(query: { readonly key: string }): TaxonomyEnumeration | null {
    this.asked.push(query.key);
    return [LEGAL_FORMS, this.nace, COUNTRIES].find((enumeration) => enumeration.key === query.key) ?? null;
  }
}

const CLASSIFIERS: Readonly<Record<string, readonly NaceCode[]>> = {
  '2': [
    { code: '10.71', labels: { ro: 'Denumirea veche', ru: 'Прежнее название' } },
    { code: '47.11', labels: { ro: 'Comerț cu amănuntul, denumirea veche' } },
  ],
  '2.1': [{ code: '10.71', labels: { ro: 'Fabricarea pâinii', ru: 'Производство хлеба' } }],
};

const vocabulary: OptionVocabulary = {
  // Each revision's own names, so a member named from the wrong one is visible (task 297).
  naceClassifierFor: ({ countryCode, revision }) =>
    countryCode === 'md' ? (CLASSIFIERS[revision] ?? null) : null,
};

const resolver = (
  over: {
    readonly locale?: Locale;
    readonly registry?: RecordingEnumerations;
    readonly offered?: ReadonlyMap<string, ReadonlySet<string>>;
    readonly admitted?: readonly string[];
  } = {},
) =>
  new OptionResolver({
    registered: { standard: 'vsme', version: '2026-05-01' },
    taxonomy: over.registry ?? new RecordingEnumerations(),
    memberLabels: { CooperativeMember: aLabel('Cooperativă') },
    vocabulary,
    locale: over.locale ?? 'ro',
    offered: over.offered ?? new Map(),
    countryName: (code) => COUNTRY_NAMES[code] ?? null,
    admits: ({ domain, member }) => domain === COUNTRIES.key && (over.admitted ?? ['country:MD', 'country:RO', 'country:BG']).includes(member),
  });

/** The shared catalogue's Romanian names, as `CountryNames` answers them — Moldova and nothing else. */
const COUNTRY_NAMES: Readonly<Record<string, string>> = { MD: 'Republica Moldova' };

describe('OptionResolver', () => {
  it('offers nothing to a field that is not a choice, and an empty list to a choice with no domain', () => {
    const options = resolver();

    expect(options.optionsFor(anElement({ key: 'NumberOfEmployees', kind: DISCLOSURE_KIND.NUMERIC }))).toBeNull();
    expect(options.optionsFor(anElement({ key: 'Unbound', kind: DISCLOSURE_KIND.ENUMERATION, domain: null }))).toEqual([]);
    expect(
      options.optionsFor(anElement({ key: 'Unregistered', kind: DISCLOSURE_KIND.ENUMERATION, domain: 'NoSuchMember' })),
    ).toEqual([]);
  });

  it('finds a VSME domain the element names bare, words it from the catalogue, and reads it once per step', () => {
    const registry = new RecordingEnumerations();
    const options = resolver({ registry });
    const domain = 'ListOfUndertakingsLegalFormsMember';
    const single = anElement({ key: 'LegalForm', kind: DISCLOSURE_KIND.ENUMERATION, domain });
    const set = anElement({ key: 'LegalForms', kind: DISCLOSURE_KIND.ENUMERATION_SET, domain });

    expect(options.optionsFor(single)).toEqual([
      { value: 'vsme:CooperativeMember', code: null, hazardous: null, label: 'Cooperativă' },
      { value: 'vsme:PartnershipMember', code: null, hazardous: null, label: null },
    ]);
    expect(options.optionsFor(set)).toBe(options.optionsFor(single));
    expect(registry.asked).toEqual(['vsme:ListOfUndertakingsLegalFormsMember']);
  });

  it('narrows the element an offered list names, and leaves another on the same domain whole (task 79.7)', () => {
    const registry = new RecordingEnumerations();
    const domain = 'ListOfUndertakingsLegalFormsMember';
    const options = resolver({ registry, offered: new Map([['Narrowed', new Set(['PartnershipMember'])]]) });

    expect(options.optionsFor(anElement({ key: 'Narrowed', kind: DISCLOSURE_KIND.ENUMERATION_SET, domain }))).toEqual([
      { value: 'vsme:PartnershipMember', code: null, hazardous: null, label: null },
    ]);
    expect(
      options.optionsFor(anElement({ key: 'Whole', kind: DISCLOSURE_KIND.ENUMERATION_SET, domain }))?.map((o) => o.value),
    ).toEqual(['vsme:CooperativeMember', 'vsme:PartnershipMember']);
    // The domain is still read once: the narrowing is per element, after the cache.
    expect(registry.asked).toEqual(['vsme:ListOfUndertakingsLegalFormsMember']);
  });

  it('names a NACE class from the platform’s classifier first, then the published name, then English', () => {
    const activity = anElement({ key: 'Activity', kind: DISCLOSURE_KIND.ENUMERATION_SET, domain: NACE.key });

    expect(resolver({ locale: 'ru' }).optionsFor(activity)?.map((option) => option.label)).toEqual([
      'Производство хлеба',
      'Розничная торговля',
      'Extraterritorial organisations',
      null,
    ]);
    expect(resolver({ locale: 'ro' }).optionsFor(activity)?.[0]).toEqual({
      value: 'nace:NACE_C1071',
      code: '10.71',
      hazardous: null,
      label: 'Fabricarea pâinii',
    });
    // A code the classifier of the members' own revision does not name keeps EFRAG's English — never the name another
    // revision gives the same code, which is another activity's (task 297).
    expect(resolver({ locale: 'ro' }).optionsFor(activity)?.[1].label).toBe('Retail sale in non-specialised stores');
  });

  it('names a member of no stated revision, or of one the country does not register, as published (task 297)', () => {
    const activity = anElement({ key: 'Activity', kind: DISCLOSURE_KIND.ENUMERATION_SET, domain: NACE.key });

    for (const revision of [null, '3']) {
      const registry = new RecordingEnumerations({ ...NACE, revision });
      expect(resolver({ registry }).optionsFor(activity)?.[0].label).toBe('Manufacture of bread');
    }
  });

  it('offers the countries a site may be in, by code, named by the shared catalogue (tasks 260, 316)', () => {
    const country = anElement({ key: 'Country', kind: DISCLOSURE_KIND.ENUMERATION, domain: COUNTRIES.key });

    expect(resolver().optionsFor(country)).toEqual([
      { value: 'country:MD', label: 'Republica Moldova', code: 'MD', hazardous: null },
      { value: 'country:RO', label: null, code: 'RO', hazardous: null },
    ]);
  });
});

/**
 * Task 260 (§12.5.6's task-260 row (1)): what an answer holds and the field does not offer is served beside the options,
 * so a reader can name it — a site's country the step pre-filled from the entity, outside the offered ones.
 */
describe('OptionResolver.heldFor', () => {
  const country = anElement({ key: 'CountryOfSite', kind: DISCLOSURE_KIND.ENUMERATION, domain: COUNTRIES.key });

  it('holds a country the write admits and the picker does not offer, by its code where the catalogue lacks a name', () => {
    expect(resolver().heldFor({ element: country, answer: 'country:BG' })).toEqual([
      { value: 'country:BG', label: null, code: 'BG', hazardous: null },
    ]);
    // What the picker offers is not held again, and the options are unchanged by what is held.
    expect(resolver().heldFor({ element: country, answer: 'country:MD' })).toEqual([]);
    expect(resolver().optionsFor(country)?.map((option) => option.value)).toEqual(['country:MD', 'country:RO']);
  });

  it('holds nothing a domain does not admit — an answer stored before task 258 — and nothing for an empty answer', () => {
    expect(resolver().heldFor({ element: country, answer: 'country:ADRefused' })).toEqual([]);
    expect(resolver({ admitted: [] }).heldFor({ element: country, answer: 'country:BG' })).toEqual([]);
    expect(resolver().heldFor({ element: country, answer: null })).toEqual([]);
  });

  it('answers null for a field that is not a choice', () => {
    expect(
      resolver().heldFor({ element: anElement({ key: 'Count', kind: DISCLOSURE_KIND.NUMERIC }), answer: '3' }),
    ).toBeNull();
  });

  it('holds a member C7’s narrowing leaves out as the domain names it, each member of a set once', () => {
    const domain = 'ListOfUndertakingsLegalFormsMember';
    const narrowed = anElement({ key: 'Narrowed', kind: DISCLOSURE_KIND.ENUMERATION_SET, domain });
    const options = resolver({ offered: new Map([['Narrowed', new Set(['PartnershipMember'])]]) });

    expect(
      options.heldFor({ element: narrowed, answer: 'vsme:CooperativeMember vsme:PartnershipMember vsme:CooperativeMember' }),
    ).toEqual([{ value: 'vsme:CooperativeMember', code: null, hazardous: null, label: 'Cooperativă' }]);
  });
});

/**
 * Task 258: the write admits only members of a choice field's domain, so an option the step serves and the write
 * refuses is a field a reporter cannot answer. Held against the shipped versions, through the shipped offered list, so
 * C7's narrowing and every domain's resolution are both the real ones.
 */
describe('every option the shipped versions serve, the write admits (task 258)', () => {
  const entries = readSeedEntries();
  const registry = new TaxonomyRegistryService(seedConfigurationStore(entries));
  const offered = new OfferedMembersService(seedConfigurationStore(entries)).offered({ standard: TAXONOMY_STANDARD.VSME });

  it.each(registry.registeredVersions({ standard: TAXONOMY_STANDARD.VSME }))('%s', (version) => {
    const registered = registry.taxonomy({ standard: TAXONOMY_STANDARD.VSME, version });
    if (registered === null) throw new Error(`${version} is registered and does not read`);
    const domains = admittedMembers({
      registered,
      axisOf: (key) => registry.axis({ standard: TAXONOMY_STANDARD.VSME, version, key }),
    });
    const options = new OptionResolver({
      registered,
      taxonomy: registry,
      memberLabels: null,
      vocabulary,
      locale: 'ro',
      offered,
      countryName: () => null,
      admits: ({ domain, member }) => domains.get(domain)?.has(member) ?? false,
    });

    const choices = registered.elements.filter((element) => isChoiceKind(element.kind));
    expect(choices).toHaveLength(13);
    for (const element of choices) {
      const served = options.optionsFor(element)?.map((option) => option.value) ?? [];
      const members = domains.get(qualifiedDomainOf(element) ?? '') ?? new Set<string>();
      expect(served.length).toBeGreaterThan(0);
      expect({ element: element.key, refused: served.filter((value) => !members.has(value)) }).toEqual({
        element: element.key,
        refused: [],
      });
    }
  });
});
