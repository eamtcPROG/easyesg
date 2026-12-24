import { GHG_SCOPE } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { ROMANIAN } from '~/test/romanian-format';
import { factorSetPayload, newFactorSource, readFactorSources, sameFactorSource, type FactorSource } from './factor-sources';

const PAYLOAD = {
  label: '2026.1',
  sources: [
    { key: 'natural_gas', ghgScope: 'scope_1', emissionFactor: '0.202544', units: { m3: '0.0095773' }, reference: 'IPCC' },
    { key: 'electricity_grid', ghgScope: 'scope_2_location_based', emissionFactor: '0.5700', units: { kWh: '0.001', MWh: '1' }, reference: 'IFI' },
  ],
};
const read = (payload: Record<string, unknown>) => readFactorSources({ payload, format: ROMANIAN });

describe('a factor set in the table', () => {
  it('goes back out exactly as it was read', () => {
    expect(factorSetPayload({ label: PAYLOAD.label, sources: read(PAYLOAD), format: ROMANIAN })).toEqual(PAYLOAD);
  });

  it('is typed with the Romanian mark, a row named by its source', () => {
    const [gas] = read(PAYLOAD);
    expect(gas.id).toBe('natural_gas');
    expect(gas.value.factor).toBe('0,202544');
    expect(gas.value.units).toEqual([{ unit: 'm3', megawattHours: '0,0095773' }]);
  });

  it('reads a draft saved half written, and writes it back half written', () => {
    const half = { label: '', sources: [{ key: 'coal', ghgScope: 'scope_1', emissionFactor: '', units: {}, reference: '' }] };
    expect(read(half)).toEqual([{ id: 'coal', value: newFactorSource('coal') }]);
    expect(factorSetPayload({ label: '', sources: read(half), format: ROMANIAN })).toEqual(half);
    expect(read({})).toEqual([]);
  });

  it('knows two rows that say the same, however they are typed', () => {
    const row: FactorSource = {
      key: 'coal',
      ghgScope: GHG_SCOPE.SCOPE_1,
      factor: '0,34',
      units: [{ unit: 't', megawattHours: '7' }, { unit: 'kg', megawattHours: '0,007' }],
      reference: 'IPCC',
    };
    const same = (b: Partial<FactorSource>) => sameFactorSource({ a: row, b: { ...row, ...b }, format: ROMANIAN });
    expect(same({ factor: '0,340', reference: ' IPCC ', units: [...row.units].reverse() })).toBe(true);
    expect(same({ factor: '0,341' })).toBe(false);
    expect(same({ ghgScope: GHG_SCOPE.SCOPE_2_LOCATION_BASED })).toBe(false);
    expect(same({ reference: 'DEFRA' })).toBe(false);
    expect(same({ units: [row.units[0]] })).toBe(false);
    expect(same({ units: [row.units[0], { unit: 'kWh', megawattHours: '0,007' }] })).toBe(false);
  });
});
