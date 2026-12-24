import { DISCLOSURE_STATE } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { siteField, siteRow } from '@/test/site-fixture';
import type { PriorValue } from './comparatives';
import { SITE_ELEMENT } from './site-fields';
import { LAST_YEAR, PROVENANCE, lastYearOf, sharedProvenance } from './site-foot';

const HERE = { ADDRESS: 'Strada Independenței 12', CITY: 'Bălți', COUNTRY: 'country:MD' } as const;

/** Last year's answers of one site, by the element each was given to. */
const priorOf = (answers: Partial<Record<keyof typeof SITE_ELEMENT, string>>) => (field: { readonly elementKey: string }) => {
  const name = (Object.keys(SITE_ELEMENT) as (keyof typeof SITE_ELEMENT)[]).find((key) => SITE_ELEMENT[key] === field.elementKey);
  const valueText = name === undefined ? undefined : answers[name];
  return valueText === undefined
    ? null
    : ({ valueText, valueNumeric: null, valueBoolean: null, valueDate: null } as unknown as PriorValue);
};

/** What a site's one foot says once for its five fields (task 292). */
describe('sharedProvenance', () => {
  it('is said once where every answer came from the company record, whatever is still empty', () => {
    expect(sharedProvenance(siteRow(HERE, { fromRecord: true }))).toBe(PROVENANCE.RECORD);
  });

  it('is said once where every answer is last year’s', () => {
    expect(sharedProvenance(siteRow(HERE, { carriedForward: true }))).toBe(PROVENANCE.CARRIED);
  });

  it('is each field’s own where they differ, and nobody’s where nothing is answered', () => {
    const [address, ...rest] = siteRow(HERE, { fromRecord: true });
    expect(address).toBeDefined();
    expect(sharedProvenance([{ ...siteRow(HERE)[0], ...address, fromRecord: false }, ...rest])).toBeNull();
    expect(sharedProvenance(siteRow())).toBeNull();
  });
});

describe('lastYearOf', () => {
  it('says nothing where last year held no such site', () => {
    expect(lastYearOf({ fields: siteRow(HERE), priorOf: priorOf({}) })).toEqual({ kind: LAST_YEAR.NONE });
  });

  it('says it is the same where every answer of last year’s stands', () => {
    expect(lastYearOf({ fields: siteRow({ ...HERE, POSTAL_CODE: 'MD-3100' }), priorOf: priorOf(HERE) })).toEqual({
      kind: LAST_YEAR.SAME,
    });
  });

  it('offers what is still empty, and nothing that is answered', () => {
    const now = lastYearOf({ fields: siteRow({ CITY: 'Bălți' }), priorOf: priorOf(HERE) });
    expect(now).toMatchObject({ kind: LAST_YEAR.DIFFERS, answers: [{ draft: HERE.ADDRESS }, { draft: 'Bălți' }, { draft: 'country:MD' }] });
    expect(now.kind === LAST_YEAR.DIFFERS && now.carry).toEqual([
      expect.objectContaining({ elementKey: SITE_ELEMENT.ADDRESS, valueText: HERE.ADDRESS, carriedForward: true }),
      expect.objectContaining({ elementKey: SITE_ELEMENT.COUNTRY, valueText: 'country:MD', carriedForward: true }),
    ]);
  });

  it('never completes this year’s address with another year’s', () => {
    const moved = lastYearOf({ fields: siteRow({ ADDRESS: 'Strada Gării 8' }), priorOf: priorOf(HERE) });
    expect(moved).toMatchObject({ kind: LAST_YEAR.DIFFERS, carry: [] });
  });

  it('leaves a declared gap declared', () => {
    const declared = siteField({ elementKey: SITE_ELEMENT.ADDRESS, state: DISCLOSURE_STATE.NOT_AVAILABLE });
    const read = lastYearOf({ fields: [declared, ...siteRow({ CITY: 'Bălți' }).slice(1)], priorOf: priorOf({ ADDRESS: 'Strada Gării 8', CITY: 'Bălți' }) });
    expect(read).toMatchObject({ kind: LAST_YEAR.DIFFERS, carry: [] });
  });

  it('knows one place from its spelling', () => {
    const read = lastYearOf({
      fields: siteRow({ COORDINATES: '47.7612, 27.9289' }),
      priorOf: priorOf({ COORDINATES: '47.761200, 27.928900' }),
    });
    expect(read).toEqual({ kind: LAST_YEAR.SAME });
  });
});
