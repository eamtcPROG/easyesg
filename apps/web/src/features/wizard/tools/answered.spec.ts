import {
  DISCLOSURE_KIND,
  DISCLOSURE_ORIGIN,
  DISCLOSURE_STATE,
  type DisclosureField,
} from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { answeredKeys, answeredLine, isQuestion, isUnanswered, leftOf, questionsOf, reveal } from './answered';
import { answerOf } from './answers-held';
import { fieldAnchor } from '@/lib/field-href';
import { siteRow } from '@/test/site-fixture';
import { writeKey } from './autosave-state';
import { layOutStep } from './step-layout';

/** The answered line and its filter (task 290; `design_spec.md` S-07's amendment of 22 Dec 2026). */
const field = (over: Partial<DisclosureField>): DisclosureField => ({
  elementKey: 'Turnover',
  changeCount: 0,
  places: null,
  dimensionKey: '',
  dimensionLabel: null,
  origin: DISCLOSURE_ORIGIN.REPORTED,
  derived: false,
  summed: false,
  derivedFrom: [],
  explanation: null,
  overriddenBy: null,
  ordinal: 0,
  currency: null,
  kind: DISCLOSURE_KIND.NUMERIC,
  periodType: 'instant',
  axes: [],
  repeating: false,
  order: 0,
  label: null,
  labelStanding: null,
  help: null,
  helpStanding: null,
  options: null,
  held: null,
  defaultValue: null,
  valueNumeric: null,
  valueText: null,
  valueBoolean: null,
  valueDate: null,
  unitCode: null,
  unitCodes: [],
  state: DISCLOSURE_STATE.OK,
  notAvailableReason: null,
  carriedForward: false,
  fromRecord: false,
  followsScope: false,
  answeredIn: null,
  applicable: true,
  applicabilityCause: null,
  drivesApplicability: false,
  ...over,
});

const line = (fields: readonly DisclosureField[], axes: ReadonlySet<string> = new Set()) => {
  const held = fields.map(answerOf);
  return answeredLine({ questions: questionsOf({ entries: layOutStep(fields, axes), held }), held });
};

describe('isQuestion', () => {
  it('is every field somebody answers, required or not', () => {
    expect(isQuestion(field({}))).toBe(true);
    expect(isQuestion(field({ carriedForward: true, valueNumeric: '4' }))).toBe(true);
    expect(isQuestion(field({ fromRecord: true, valueNumeric: '4' }))).toBe(true);
  });

  it('is not a figure the platform works out', () => {
    expect(isQuestion(field({ derived: true }))).toBe(false);
    expect(isQuestion(field({ elementKey: 'GrossScope1GreenhouseGasEmissions', origin: DISCLOSURE_ORIGIN.CALCULATED }))).toBe(false);
    expect(isQuestion(field({ elementKey: 'GrossScope1GreenhouseGasEmissions', origin: DISCLOSURE_ORIGIN.OVERRIDDEN }))).toBe(false);
    // Typed by hand it is a question like any other.
    expect(isQuestion(field({ elementKey: 'GrossScope1GreenhouseGasEmissions' }))).toBe(true);
  });

  it('is not what another place answers, nor what the reader is not asked', () => {
    expect(isQuestion(field({ followsScope: true }))).toBe(false);
    expect(isQuestion(field({ answeredIn: 'B3' }))).toBe(false);
    expect(isQuestion(field({ applicable: false, valueNumeric: '4' }))).toBe(false);
  });
});

describe('isUnanswered', () => {
  it('is a question holding nothing, and never one with a gap declared or a value offered for it', () => {
    expect(isUnanswered(field({}))).toBe(true);
    expect(isUnanswered(field({ valueNumeric: '0' }))).toBe(false);
    expect(isUnanswered(field({ state: DISCLOSURE_STATE.NOT_AVAILABLE, notAvailableReason: 'x' }))).toBe(false);
    expect(isUnanswered(field({ derived: true }))).toBe(false);
    // The step commits a shown default on arrival, so the field already reads as answered.
    expect(
      isUnanswered(
        field({ defaultValue: { valueNumeric: '12', valueText: null, valueBoolean: null, valueDate: null } }),
      ),
    ).toBe(false);
  });
});

describe('answeredLine', () => {
  it('counts a value, a zero and a declared gap as answered', () => {
    expect(
      line([
        field({ elementKey: 'A', valueNumeric: '0' }),
        field({ elementKey: 'B', state: DISCLOSURE_STATE.NOT_AVAILABLE, notAvailableReason: 'x' }),
        field({ elementKey: 'C' }),
        field({ elementKey: 'D', derived: true, valueNumeric: '9' }),
      ]),
    ).toEqual({ asked: 3, answered: 2 });
  });

  it('counts each site’s question on its own', () => {
    const site = { axes: ['IdentifierOfSiteTypedAxis'], repeating: true };
    expect(line([field({ ...site, ordinal: 0, valueNumeric: '1' }), field({ ...site, ordinal: 1 })])).toEqual({
      asked: 2,
      answered: 1,
    });
  });

  it('reads the answers as the wizard holds them, so an unsent one counts at once', () => {
    const empty = field({});
    const held = [{ ...answerOf(empty), valueNumeric: '7' }];
    expect(answeredLine({ questions: questionsOf({ entries: layOutStep([empty]), held }), held })).toEqual({
      asked: 1,
      answered: 1,
    });
  });

  it('asks nothing of a row nobody has named, and its whole row once an answer names it', () => {
    const waste = new Set(['TypeOfWasteAxis']);
    const row = [
      field({ elementKey: 'Diverted', axes: ['TypeOfWasteAxis'] }),
      field({ elementKey: 'Disposed', axes: ['TypeOfWasteAxis'] }),
    ];
    expect(line(row, waste)).toEqual({ asked: 0, answered: 0 });
    const held = [...row.map(answerOf), { ...answerOf(row[0]), dimensionKey: 'ewc:020304', valueNumeric: '4' }];
    expect(answeredLine({ questions: questionsOf({ entries: layOutStep(row, waste), held }), held })).toEqual({
      asked: 2,
      answered: 1,
    });
  });
});

describe('leftOf', () => {
  const answered = field({ elementKey: 'A', valueNumeric: '1' });
  const empty = field({ elementKey: 'B' });

  it('is the whole step while the switch is off', () => {
    const entries = layOutStep([answered, empty]);
    expect(leftOf({ entries, hidden: null })).toBe(entries);
  });

  it('drops what held an answer when it was turned on, and keeps what is answered since', () => {
    const hidden = answeredKeys([answered, empty].map(answerOf));
    const entries = layOutStep([answered, { ...empty, valueNumeric: '2' }]);
    expect(leftOf({ entries, hidden })).toEqual([entries[1]]);
  });

  it('keeps a group for the part still to answer, and drops one with none', () => {
    const energy = (elementKey: string, dimensionKey: string, valueNumeric: string | null) =>
      field({ elementKey, dimensionKey, valueNumeric, axes: ['BreakdownOfEnergyConsumptionAxis'] });
    const rows = [energy('E', 'R', '120'), energy('E', 'N', null), energy('F', 'R', '1'), energy('F', 'N', '2')];
    const left = leftOf({ entries: layOutStep(rows), hidden: answeredKeys(rows.map(answerOf)) });
    expect(left).toHaveLength(1);
    expect(left[0]).toMatchObject({ elementKey: 'E', fields: [{ dimensionKey: 'N' }] });
  });
});

describe('leftOf over a group with a worked-out total', () => {
  const part = (dimensionKey: string, over: Partial<DisclosureField>) =>
    field({ elementKey: 'E', dimensionKey, axes: ['BreakdownOfEnergyConsumptionAxis'], ...over });

  it('keeps the total beside the part it waits on, and not on its own', () => {
    const rows = [part('R', { valueNumeric: '120' }), part('N', {}), part('T', { derived: true, valueNumeric: '120' })];
    const [kept] = leftOf({ entries: layOutStep(rows), hidden: answeredKeys(rows.map(answerOf)) });
    expect(kept).toMatchObject({ fields: [{ dimensionKey: 'N' }, { dimensionKey: 'T' }] });

    const done = [part('R', { valueNumeric: '120' }), part('T', { derived: true })];
    expect(leftOf({ entries: layOutStep(done), hidden: answeredKeys(done.map(answerOf)) })).toEqual([]);
  });
});

describe('leftOf over a site', () => {
  it('keeps the card whole while one of its five questions is open: a match and a pin write to all of them (task 292)', () => {
    const open = siteRow({ ADDRESS: 'Strada Independenței 12', CITY: 'Bălți', COUNTRY: 'country:MD' });
    const left = leftOf({ entries: layOutStep(open), hidden: answeredKeys(open.map(answerOf)) });
    expect(left).toEqual(layOutStep(open));

    const done = siteRow({
      ADDRESS: 'Strada Independenței 12',
      POSTAL_CODE: 'MD-3100',
      CITY: 'Bălți',
      COUNTRY: 'country:MD',
      COORDINATES: '47.7612, 27.9289',
    });
    expect(leftOf({ entries: layOutStep(done), hidden: answeredKeys(done.map(answerOf)) })).toEqual([]);
  });
});

describe('reveal', () => {
  const hidden = new Set([writeKey({ elementKey: 'A' }), writeKey({ elementKey: 'B' })]);

  it('brings back the one field an address names', () => {
    expect(reveal({ hidden, hash: `#${fieldAnchor(writeKey({ elementKey: 'A' }))}` })).toEqual(
      new Set([writeKey({ elementKey: 'B' })]),
    );
  });

  it('is the same set where the address names nothing hidden', () => {
    expect(reveal({ hidden, hash: '#disclosure-Elsewhere' })).toBe(hidden);
    expect(reveal({ hidden, hash: '' })).toBe(hidden);
  });
});
