import type { NaceCodeMatch } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { IDENTIFIER_FAULT } from '@/features/entities/tools/identifiers';
import { askedDetails, COMPANY_DETAIL, givenDetails, idnoProblem, missingDetails, NO_DETAILS } from './company-details';

const ALL = Object.values(COMPANY_DETAIL);

const HELD = { idno: '1003600158022', legalForm: 'srl', naceCodes: ['2:10.71'] };

describe('missingDetails', () => {
  it('names all three for a company founded with a name alone', () => {
    expect(missingDetails({ idno: null, legalForm: null, naceCodes: [] })).toEqual(ALL);
  });

  it.each([
    [COMPANY_DETAIL.IDNO, { idno: null }],
    [COMPANY_DETAIL.LEGAL_FORM, { legalForm: null }],
    [COMPANY_DETAIL.ACTIVITIES, { naceCodes: [] }],
  ])('names %s alone where the record holds the others', (detail, lacking) => {
    expect(missingDetails({ ...HELD, ...lacking })).toEqual([detail]);
  });

  it('names nothing where the record holds them all', () => {
    expect(missingDetails(HELD)).toEqual([]);
  });
});

describe('askedDetails', () => {
  const offers = { legalForms: [{ value: 'srl', label: 'SRL' }], suggestions: [] };

  it('asks what is missing of a reader who may write to the record, and nothing of anybody else', () => {
    expect(askedDetails({ missing: ALL, offers })).toEqual(ALL);
    expect(askedDetails({ missing: ALL, offers: null })).toEqual([]);
  });

  it('leaves the legal form out where there is no list to choose from', () => {
    expect(askedDetails({ missing: ALL, offers: { ...offers, legalForms: [] } })).toEqual([
      COMPANY_DETAIL.IDNO,
      COMPANY_DETAIL.ACTIVITIES,
    ]);
  });
});

describe('idnoProblem', () => {
  const typed = (idno: string) => ({ ...NO_DETAILS, idno });

  it.each([
    ['1003600158022', null],
    ['', null],
    ['100360015802', IDENTIFIER_FAULT.MALFORMED],
    ['1003600158023', IDENTIFIER_FAULT.CHECK_DIGITS],
  ])('reads %j as %s', (idno, problem) => {
    expect(idnoProblem({ details: typed(idno), asked: ALL })).toBe(problem);
  });

  // The record gained one while the page was open: a field no longer drawn cannot hold the press.
  it('judges none that is not asked', () => {
    expect(idnoProblem({ details: typed('1'), asked: [] })).toBeNull();
  });
});

describe('givenDetails', () => {
  const BREAD = { key: '2:10.71', code: '10.71', label: 'Fabricarea pâinii' } as NaceCodeMatch;
  const GIVEN = { idno: ' 1003600158022 ', legalForm: 'srl', activities: [BREAD] };

  it('sends nothing at all where nothing was given, a blank IDNO included', () => {
    expect(givenDetails({ details: NO_DETAILS, asked: ALL })).toBeUndefined();
    expect(givenDetails({ details: { ...NO_DETAILS, idno: '  ' }, asked: ALL })).toBeUndefined();
  });

  it('sends each that was, the IDNO trimmed and an activity by its key', () => {
    expect(givenDetails({ details: GIVEN, asked: ALL })).toEqual({
      idno: '1003600158022',
      legalForm: 'srl',
      naceCodes: ['2:10.71'],
    });
  });

  it('sends only what is asked', () => {
    expect(givenDetails({ details: GIVEN, asked: [COMPANY_DETAIL.LEGAL_FORM] })).toEqual({ legalForm: 'srl' });
  });
});
