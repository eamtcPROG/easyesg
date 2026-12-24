import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SAMPLE_REPORT, electricityFigures } from './sample-report';

/** The example's figures, against the factor set the platform is seeded with and against one another. */
type Source = { readonly key: string; readonly emissionFactor: string; readonly units?: { readonly l?: string } };

const sourcesIn = (node: unknown): readonly Source[] => {
  if (typeof node !== 'object' || node === null) return [];
  if ('key' in node && 'emissionFactor' in node) return [node as Source];
  return Object.values(node).flatMap(sourcesIn);
};

const factorSet: unknown = JSON.parse(
  readFileSync(resolve(process.cwd(), '../../config/seed/emission-factor-set.md.json'), 'utf8'),
);

const sourceOf = (key: string): Source => {
  const found = sourcesIn(factorSet).filter((source) => source.key === key);
  if (found.length === 0) throw new Error(`the seeded factor set names no ${key}`);
  return found[found.length - 1];
};

/** A thousand MWh, so the tenth the figures are rounded to is finer than any digit a factor could lose. */
const MANY_KILOWATT_HOURS = 1_000_000_000;

describe('the home’s example report', () => {
  it('counts electricity by the seeded grid factor', () => {
    const { megawattHours, tonnes } = electricityFigures(MANY_KILOWATT_HOURS);
    expect(megawattHours).toBe(1_000_000);
    expect(tonnes).toBe(Number(sourceOf('electricity_grid').emissionFactor) * 1_000_000);
  });

  it('counts diesel by the seeded road-diesel factor and its litre', () => {
    const diesel = sourceOf('diesel_road');
    const megawattHours = SAMPLE_REPORT.dieselLitres * Number(diesel.units?.l);
    expect(SAMPLE_REPORT.fuelMwh).toBeCloseTo(megawattHours, 1);
    expect(SAMPLE_REPORT.fuelTonnes).toBeCloseTo(megawattHours * Number(diesel.emissionFactor), 1);
  });

  it('adds up, to the tenth each figure is printed to', () => {
    expect(electricityFigures(SAMPLE_REPORT.kilowattHours)).toEqual({
      megawattHours: SAMPLE_REPORT.powerMwh,
      tonnes: SAMPLE_REPORT.powerTonnes,
    });
    expect(SAMPLE_REPORT.powerMwh + SAMPLE_REPORT.fuelMwh).toBeCloseTo(SAMPLE_REPORT.energyMwh, 1);
    // The two parts printed beside their total on the page: 28.7 and 8.6 are read as 37.2, each rounded on its own.
    expect(Math.abs(SAMPLE_REPORT.powerTonnes + SAMPLE_REPORT.fuelTonnes - SAMPLE_REPORT.tonnes)).toBeLessThanOrEqual(0.11);
  });
});
