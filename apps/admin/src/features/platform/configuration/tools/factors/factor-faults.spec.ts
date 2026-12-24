import { GHG_SCOPE } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { ROMANIAN } from '~/test/romanian-format';
import { FACTOR_FAULT, FACTOR_FIELD, factorFaults, factorFaultsInDraft, factorFieldId } from './factor-faults';
import { newFactorSource, type FactorHeader, type FactorSource } from './factor-sources';

const HEADER: FactorHeader = { label: '2027.1', validFrom: '2027-01-01', validTo: '' };
const COAL: FactorSource = {
  key: 'coal',
  ghgScope: GHG_SCOPE.SCOPE_1,
  factor: '0,34',
  units: [{ unit: 't', megawattHours: '7' }],
  reference: 'IPCC',
};
const IN_FORCE = { revision: 1, validFrom: null, validTo: '2027-01-01', publishedAt: 1, revertsTo: null, payload: {} };
const faults = (input: { readonly header?: Partial<FactorHeader>; readonly source?: Partial<FactorSource> } = {}) =>
  factorFaults({
    header: { ...HEADER, ...input.header },
    sources: [{ id: COAL.key, value: { ...COAL, ...input.source } }],
    revisions: [IN_FORCE],
    format: ROMANIAN,
  });

describe('what a factor revision still lacks', () => {
  it('is nothing once every field is filled in', () => {
    expect(faults()).toEqual([]);
  });

  it('names each empty field of a source just added', () => {
    expect(faults({ source: newFactorSource('coal') })).toEqual([
      { field: FACTOR_FIELD.FACTOR, source: 'coal', fault: FACTOR_FAULT.MISSING, text: '' },
      { field: FACTOR_FIELD.UNITS, source: 'coal', fault: FACTOR_FAULT.MISSING },
      { field: FACTOR_FIELD.REFERENCE, source: 'coal', fault: FACTOR_FAULT.MISSING },
    ]);
  });

  it('takes a factor of zero, never a conversion of zero', () => {
    expect(faults({ source: { factor: '0' } })).toEqual([]);
    expect(faults({ source: { units: [{ unit: 't', megawattHours: '0' }] } })).toEqual([
      { field: FACTOR_FIELD.UNITS, source: 'coal', unit: 't', fault: FACTOR_FAULT.NOT_POSITIVE, text: '0' },
    ]);
  });

  it('asks for the label, for an end after its start and for periods of its own', () => {
    expect(faults({ header: { label: ' ' } })).toEqual([{ field: FACTOR_FIELD.LABEL, source: null, fault: FACTOR_FAULT.MISSING }]);
    expect(faults({ header: { validTo: '2026-01-01' } })).toEqual([
      { field: FACTOR_FIELD.VALID_TO, source: null, fault: FACTOR_FAULT.ENDS_FIRST },
    ]);
    expect(faults({ header: { validFrom: '2026-06-01' } })).toEqual([
      { field: FACTOR_FIELD.VALID_FROM, source: null, fault: FACTOR_FAULT.OVERLAPS },
    ]);
  });

  it('lets a draft be saved half written, but not with a number nobody can read back', () => {
    expect(factorFaultsInDraft(faults({ header: { label: '', validFrom: '2026-06-01' }, source: { factor: '' } }))).toEqual([]);
    expect(factorFaultsInDraft(faults({ source: { factor: '1.700' } }))).toHaveLength(1);
    expect(factorFaultsInDraft(faults({ header: { validTo: '2026-01-01' } }))).toHaveLength(1);
  });

  it('gives every field an address of its own', () => {
    expect(factorFieldId({ scope: 'md', field: FACTOR_FIELD.LABEL })).toBe('factor-md-label');
    expect(factorFieldId({ scope: 'md', field: FACTOR_FIELD.UNITS, source: 'coal', unit: 't' })).toBe('factor-md-coal-units-t');
  });
});
