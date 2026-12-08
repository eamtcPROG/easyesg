import { inColumnUnit } from './figure-units';

describe('inColumnUnit (the task-250 row (6))', () => {
  it('converts kilograms to tonnes exactly', () => {
    expect(inColumnUnit({ value: '1250.5', unit: 'kg' })).toEqual({ value: '1.2505', unit: 't' });
  });

  it('converts square kilometres to hectares exactly', () => {
    expect(inColumnUnit({ value: '0.37', unit: 'sqkm' })).toEqual({ value: '37', unit: 'ha' });
  });

  it('leaves a unit with no exact conversion, and no unit, as reported', () => {
    expect(inColumnUnit({ value: '12', unit: 't' })).toEqual({ value: '12', unit: 't' });
    expect(inColumnUnit({ value: '900000', unit: 'EUR' })).toEqual({ value: '900000', unit: 'EUR' });
    expect(inColumnUnit({ value: '7', unit: null })).toEqual({ value: '7', unit: null });
  });
});
