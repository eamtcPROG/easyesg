import { GHG_SCOPE } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { ROW_CHANGE, type EditedRow } from '../editing/edited-rows';
import { newFactorSource, type FactorSource } from './factor-sources';
import { FACTOR_SHOW, NEW_SOURCES, countFactors, factorGroups } from './factor-table';

const NAMES: Readonly<Record<string, string>> = { coal: 'Cărbune', diesel: 'Motorină', grid: 'Electricitate din rețea' };
const row = (key: string, more: Partial<EditedRow<FactorSource>> = {}): EditedRow<FactorSource> => ({
  id: key,
  base: newFactorSource(key),
  value: newFactorSource(key),
  change: ROW_CHANGE.NONE,
  ...more,
});
const GRID: FactorSource = { ...newFactorSource('grid'), ghgScope: GHG_SCOPE.SCOPE_2_LOCATION_BASED };
const ROWS = [row('coal'), row('diesel', { value: null, change: ROW_CHANGE.REMOVED }), row('grid', { base: GRID, value: GRID })];
const groups = (show: Parameters<typeof countFactors>[1], search = '') =>
  factorGroups({ rows: ROWS, show, search, nameOf: (key) => NAMES[key] ?? '' }).map((group) => [
    group.key,
    group.rows.map((each) => each.id),
  ]);

describe('the factor table', () => {
  it('groups by scope, a source taken out keeping its place', () => {
    expect(groups(FACTOR_SHOW.ALL)).toEqual([
      [GHG_SCOPE.SCOPE_1, ['coal', 'diesel']],
      [GHG_SCOPE.SCOPE_2_LOCATION_BASED, ['grid']],
    ]);
  });

  it('narrows by scope, by what changed and by a word typed without its marks', () => {
    expect(groups(FACTOR_SHOW.SCOPE_2)).toEqual([[GHG_SCOPE.SCOPE_2_LOCATION_BASED, ['grid']]]);
    expect(groups(FACTOR_SHOW.CHANGED)).toEqual([[GHG_SCOPE.SCOPE_1, ['diesel']]]);
    expect(groups(FACTOR_SHOW.ALL, ' carb')).toEqual([[GHG_SCOPE.SCOPE_1, ['coal']]]);
    expect(groups(FACTOR_SHOW.ALL, 'xyz')).toEqual([]);
    expect(Object.values(FACTOR_SHOW).map((show) => countFactors(ROWS, show))).toEqual([3, 2, 1, 1]);
  });

  it('keeps a source where it was while its scope is changed, and one just added above them all', () => {
    const moved = { ...newFactorSource('coal'), ghgScope: GHG_SCOPE.SCOPE_2_LOCATION_BASED };
    const rows = [row('coal', { value: moved, change: ROW_CHANGE.CHANGED }), row('grid', { base: null, change: ROW_CHANGE.ADDED })];
    const found = factorGroups({ rows, show: FACTOR_SHOW.ALL, search: '', nameOf: (key) => key });
    expect(found.map((group) => group.key)).toEqual([NEW_SOURCES, GHG_SCOPE.SCOPE_1]);
  });
});
