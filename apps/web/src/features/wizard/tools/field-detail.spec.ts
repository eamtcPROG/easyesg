import { describe, expect, it } from 'vitest';
import { FIELD_DETAIL, fieldDetail } from './field-detail';

/** Telling a finding's field from its siblings (task 42.2). */
const COUNTRIES = { MD: 'Republica Moldova' };

describe('fieldDetail', () => {
  it('names a member by the read’s label first, then a country by this app’s own name', () => {
    expect(fieldDetail({ field: { dimensionKey: 'RenewableEnergyMember', position: null, memberLabel: 'Regenerabilă' }, countries: COUNTRIES })).toEqual({
      kind: FIELD_DETAIL.MEMBER,
      label: 'Regenerabilă',
    });
    expect(fieldDetail({ field: { dimensionKey: 'MD', position: null, memberLabel: null }, countries: COUNTRIES })).toEqual({
      kind: FIELD_DETAIL.MEMBER,
      label: 'Republica Moldova',
    });
  });

  it('names a later row of a repeating group by its position, and says nothing of a first or single row', () => {
    expect(fieldDetail({ field: { dimensionKey: '', position: 2, memberLabel: null }, countries: COUNTRIES })).toEqual({
      kind: FIELD_DETAIL.ROW,
      position: 2,
    });
    expect(fieldDetail({ field: { dimensionKey: '', position: 1, memberLabel: null }, countries: COUNTRIES })).toBeNull();
    expect(fieldDetail({ field: { dimensionKey: '', position: null, memberLabel: null }, countries: COUNTRIES })).toBeNull();
  });

  it('never shows an unnamed member’s key', () => {
    expect(fieldDetail({ field: { dimensionKey: 'SomeAxisMember', position: null, memberLabel: null }, countries: COUNTRIES })).toBeNull();
  });
});
