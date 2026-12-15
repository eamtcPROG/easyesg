import type { FieldStanding } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { applyFieldOf } from './apply-field';

const fields = [
  { key: 'GrossScope1GreenhouseGasEmissions', label: 'Scope 1' },
  { key: 'GrossLocationBasedScope2GreenhouseGasEmissions', label: 'Scope 2' },
  { key: 'EnergyConsumption', label: 'Energy' },
];
const standing = (elementKey: string, answered: boolean): FieldStanding => ({
  elementKey,
  module: 'B3',
  dimensionKey: '',
  ordinal: 0,
  answered,
});

describe('applyFieldOf', () => {
  it('opens the first of the article’s fields the report leaves unanswered, in the article’s order', () => {
    const standings = [
      standing('EnergyConsumption', false),
      standing('GrossScope1GreenhouseGasEmissions', true),
      standing('GrossLocationBasedScope2GreenhouseGasEmissions', false),
    ];
    expect(applyFieldOf({ fields, standings })).toEqual({
      label: 'Scope 2',
      standing: standings[2],
    });
  });

  it('opens the first it presents where every one is answered', () => {
    const standings = [standing('EnergyConsumption', true), standing('GrossLocationBasedScope2GreenhouseGasEmissions', true)];
    expect(applyFieldOf({ fields, standings })?.label).toBe('Scope 2');
  });

  it('is none where the report presents none of them, or the article names none', () => {
    expect(applyFieldOf({ fields, standings: [] })).toBeNull();
    expect(applyFieldOf({ fields: [], standings: [standing('EnergyConsumption', false)] })).toBeNull();
  });
});
