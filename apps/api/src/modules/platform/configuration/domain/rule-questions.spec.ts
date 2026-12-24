import { LABEL_STANDING, type DisclosureLabel } from '@easyesg/i18n';
import {
  DISCLOSURE_KIND,
  ENUMERATION_TAXONOMY,
  PERIOD_TYPE,
  type EnumerationTaxonomy,
  type TaxonomyAxis,
  type TaxonomyElement,
  type TaxonomyEnumeration,
  type TaxonomyMember,
} from '@api/contracts/taxonomy-registry.port';
import { ruleQuestions, type LabelledVersion } from './rule-questions';

/** A-05's questions (task 295): the standard's, across its versions, with the two kinds of field no version labels. */

const label = (text: string): DisclosureLabel => ({ text, standing: LABEL_STANDING.PLATFORM_AUTHORED });
const member = (key: string): TaxonomyMember => ({ key, code: null, hazardous: null, parent: null, labels: {} });
const element = (key: string, over: Partial<TaxonomyElement> = {}): TaxonomyElement => ({
  key,
  modules: ['B1'],
  section: 'B1',
  order: 0,
  parent: null,
  kind: DISCLOSURE_KIND.NUMERIC,
  xbrlType: '',
  periodType: PERIOD_TYPE.DURATION,
  domain: null,
  axes: [],
  unitCodes: [],
  ...over,
});
const axis = (key: string, over: Partial<TaxonomyAxis>): TaxonomyAxis => ({
  key,
  typed: false,
  defaultMember: null,
  members: [],
  memberTaxonomy: null,
  ...over,
});
const domain = (taxonomy: EnumerationTaxonomy, name: string, members: readonly string[]): TaxonomyEnumeration => ({
  key: `${taxonomy}:${name}`,
  taxonomy,
  external: null,
  revision: null,
  members: members.map(member),
});

const version = (input: {
  readonly elements: readonly TaxonomyElement[];
  readonly labels: Record<string, string>;
  readonly memberLabels?: Record<string, string>;
  readonly enumerations?: readonly TaxonomyEnumeration[];
  readonly axes?: readonly TaxonomyAxis[];
}): LabelledVersion => ({
  taxonomy: { standard: 'vsme', version: '', modules: ['B1', 'B8'], elements: input.elements, enumerations: input.enumerations ?? [] },
  labels: Object.fromEntries(Object.entries(input.labels).map(([key, text]) => [key, label(text)])),
  memberLabels: Object.fromEntries(Object.entries(input.memberLabels ?? {}).map(([key, text]) => [key, label(text)])),
  axes: new Map((input.axes ?? []).map((each) => [each.key, each])),
});

const read = (versions: readonly LabelledVersion[], over: Partial<Parameters<typeof ruleQuestions>[0]> = {}) =>
  ruleQuestions({ versions, entityFields: {}, entityFieldModule: 'B1', inputNames: {}, inputOwners: new Map(), ...over });

describe('ruleQuestions (task 295)', () => {
  it('names a question as the newest version does, and keeps one an older version alone holds', () => {
    const { questions } = read([
      version({ elements: [element('Turnover')], labels: { Turnover: 'Cifra de afaceri' } }),
      version({
        elements: [element('Turnover'), element('Withdrawn')],
        labels: { Turnover: 'Venituri', Withdrawn: 'O întrebare retrasă' },
      }),
    ]);
    expect(questions.map(({ key, name }) => [key, name])).toEqual([
      ['Turnover', 'Cifra de afaceri'],
      ['Withdrawn', 'O întrebare retrasă'],
    ]);
  });

  it('leaves out a question no version labels rather than naming it by its key', () => {
    expect(read([version({ elements: [element('Unlabelled')], labels: {} })]).questions).toEqual([]);
  });

  it('puts the entity’s fields first in their module, and a value a figure is worked out from after that figure', () => {
    const { questions } = read(
      [
        version({
          elements: [element('Employees'), element('TurnoverRate', { modules: ['B8'] }), element('After', { modules: ['B8'] })],
          labels: { Employees: 'Angajați', TurnoverRate: 'Fluctuația', After: 'Alta' },
        }),
      ],
      {
        entityFields: { 'entity:idno': 'IDNO' },
        inputNames: { 'input:Left': 'Plecați', 'input:AtStart': 'La început' },
        inputOwners: new Map([
          ['Left', 'TurnoverRate'],
          ['AtStart', 'TurnoverRate'],
          // Worded by no catalogue: left out, like a question without a label.
          ['Unworded', 'TurnoverRate'],
        ]),
      },
    );
    expect(questions.map(({ key, module, kind }) => [key, module, kind])).toEqual([
      ['entity:idno', 'B1', null],
      ['Employees', 'B1', DISCLOSURE_KIND.NUMERIC],
      ['TurnoverRate', 'B8', DISCLOSURE_KIND.NUMERIC],
      ['input:AtStart', 'B8', null],
      ['input:Left', 'B8', null],
      ['After', 'B8', DISCLOSURE_KIND.NUMERIC],
    ]);
  });

  it('says how a question is answered, and lists the standard’s own choices and breakdowns once', () => {
    const { questions, memberLists } = read([
      version({
        elements: [
          element('Issues', { kind: DISCLOSURE_KIND.ENUMERATION_SET, domain: 'IssuesMember', axes: ['SiteAxis'] }),
          element('IssuesAgain', { kind: DISCLOSURE_KIND.ENUMERATION, domain: 'vsme:IssuesMember' }),
          element('Activity', { kind: DISCLOSURE_KIND.ENUMERATION, domain: 'nace:Activity' }),
          element('Energy', { axes: ['EnergyAxis'] }),
          element('ByCountry', { axes: ['CountryAxis'] }),
        ],
        labels: { Issues: 'I', IssuesAgain: 'II', Activity: 'A', Energy: 'E', ByCountry: 'C' },
        memberLabels: { ClimateMember: 'Clima', RenewableMember: 'Regenerabilă' },
        enumerations: [
          domain(ENUMERATION_TAXONOMY.VSME, 'IssuesMember', ['ClimateMember', 'UnwordedMember']),
          domain(ENUMERATION_TAXONOMY.NACE, 'Activity', ['NACE_A']),
        ],
        axes: [
          axis('SiteAxis', { typed: true }),
          axis('EnergyAxis', { members: [member('RenewableMember')] }),
          axis('CountryAxis', { members: [member('MD')], memberTaxonomy: ENUMERATION_TAXONOMY.COUNTRY }),
        ],
      }),
    ]);
    expect(questions.map(({ key, rows, choices, breakdown, bySection }) => ({ key, rows, choices, breakdown, bySection }))).toEqual([
      { key: 'Issues', rows: true, choices: 'vsme:IssuesMember', breakdown: null, bySection: false },
      { key: 'IssuesAgain', rows: false, choices: 'vsme:IssuesMember', breakdown: null, bySection: false },
      { key: 'Activity', rows: false, choices: null, breakdown: null, bySection: true },
      { key: 'Energy', rows: false, choices: null, breakdown: 'EnergyAxis', bySection: false },
      { key: 'ByCountry', rows: false, choices: null, breakdown: null, bySection: false },
    ]);
    expect(memberLists).toEqual([
      { key: 'vsme:IssuesMember', members: [{ key: 'ClimateMember', qualified: 'vsme:ClimateMember', name: 'Clima' }] },
      { key: 'EnergyAxis', members: [{ key: 'RenewableMember', qualified: 'vsme:RenewableMember', name: 'Regenerabilă' }] },
    ]);
  });
});
