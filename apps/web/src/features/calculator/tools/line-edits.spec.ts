import { describe, expect, it } from 'vitest';
import {
  LINE_EDIT,
  LINE_REFUSAL,
  figureEdit,
  monthEdit,
  nameEdit,
  overrideEdit,
  reasonEdit,
  shownQuantity,
  unitEdit,
} from './line-edits';
import type { LineView } from './lines';

const MONTHS = ['40', '45', null, '38', '30', '22', '18', '17', '21', '33', '41', '48.5'];

const annual: LineView = {
  id: 'l1',
  siteOrdinal: 0,
  sourceKey: 'natural_gas',
  description: null,
  quantity: '500',
  unitCode: 'm3',
  notAvailableReason: null,
  monthlyQuantities: null,
  overrideTonnes: null,
  overrideExplanation: null,
  overriddenBy: null,
  pending: false,
};
const monthly: LineView = { ...annual, quantity: '353.5', monthlyQuantities: MONTHS };
const explained: LineView = { ...annual, quantity: null, unitCode: null, notAvailableReason: 'Billed with the rent' };

const request = (edit: ReturnType<typeof figureEdit>) => (edit.kind === LINE_EDIT.WRITE ? edit.request : null);

describe('a line entered by month, shown as one figure (task 291)', () => {
  it('shows the months’ total, before the server has summed them too', () => {
    expect(shownQuantity(monthly)).toBe('353.5');
    expect(shownQuantity({ ...monthly, quantity: null })).toBe('353.5');
    expect(shownQuantity(explained)).toBeNull();
  });

  it('writes nothing for the total left as it is, however it is typed', () => {
    for (const value of ['353.5', '353.50', '0353.5']) {
      expect(figureEdit({ line: monthly, value, unit: 'm3' })).toEqual({ kind: LINE_EDIT.UNCHANGED });
    }
    // A whole number's own zeros are digits, never padding.
    expect(request(figureEdit({ line: { ...annual, quantity: '500' }, value: '5', unit: 'm3' }))).toMatchObject({ quantity: '5' });
  });

  it('gives the months up for a different figure, and only then', () => {
    const edit = request(figureEdit({ line: monthly, value: '360', unit: 'm3' }));
    expect(edit).toMatchObject({ quantity: '360', unitCode: 'm3' });
    expect(edit).not.toHaveProperty('monthlyQuantities');
  });

  it('keeps the months when the unit, the name or the substitute changes', () => {
    expect(request(unitEdit({ line: monthly, unit: 'l' }))).toMatchObject({ unitCode: 'l', monthlyQuantities: MONTHS });
    expect(request(nameEdit({ line: monthly, name: 'Ovens' }))).toMatchObject({ description: 'Ovens', monthlyQuantities: MONTHS });
    expect(request(overrideEdit({ line: monthly, override: { tonnesCo2e: '0.8', explanation: 'Metered' } }))).toMatchObject({
      overrideTonnes: '0.8',
      monthlyQuantities: MONTHS,
    });
  });
});

describe('a line’s other edits (task 39.1)', () => {
  it('refuses to leave a line with neither a figure nor a reason, and asks nothing of an empty one', () => {
    expect(figureEdit({ line: annual, value: null, unit: 'm3' })).toEqual({ kind: LINE_EDIT.REFUSED, why: LINE_REFUSAL.REQUIRED });
    expect(figureEdit({ line: explained, value: null, unit: 'm3' })).toEqual({ kind: LINE_EDIT.UNCHANGED });
  });

  it('asks for a unit before a figure or a month is written without one', () => {
    expect(figureEdit({ line: explained, value: '12', unit: null })).toEqual({ kind: LINE_EDIT.REFUSED, why: LINE_REFUSAL.UNIT });
    expect(monthEdit({ line: explained, index: 0, value: '12', unit: null, length: 12 })).toEqual({
      kind: LINE_EDIT.REFUSED,
      why: LINE_REFUSAL.UNIT,
    });
    // A unit chosen before any figure has nothing to be written with: the card remembers it.
    expect(unitEdit({ line: explained, unit: 'l' })).toEqual({ kind: LINE_EDIT.UNCHANGED });
  });

  it('writes a figure in place of a reason', () => {
    expect(request(figureEdit({ line: explained, value: '12', unit: 'm3' }))).toEqual({
      siteOrdinal: 0,
      sourceKey: 'natural_gas',
      description: null,
      quantity: '12',
      unitCode: 'm3',
    });
  });

  it('writes one month among twelve, and refuses to empty the last', () => {
    expect(request(monthEdit({ line: monthly, index: 2, value: '39', unit: 'm3', length: 12 }))).toMatchObject({
      monthlyQuantities: ['40', '45', '39', '38', '30', '22', '18', '17', '21', '33', '41', '48.5'],
    });
    const single = { ...monthly, monthlyQuantities: ['40', ...Array.from({ length: 11 }, () => null)] };
    expect(monthEdit({ line: single, index: 0, value: null, unit: 'm3', length: 12 })).toEqual({
      kind: LINE_EDIT.REFUSED,
      why: LINE_REFUSAL.NO_MONTH,
    });
  });

  it('writes a reason in place of the figure, and refuses a blank one', () => {
    expect(request(reasonEdit({ line: monthly, reason: ' Billed with the rent ' }))).toEqual({
      siteOrdinal: 0,
      sourceKey: 'natural_gas',
      description: null,
      notAvailableReason: 'Billed with the rent',
    });
    expect(reasonEdit({ line: annual, reason: '  ' })).toEqual({ kind: LINE_EDIT.REFUSED, why: LINE_REFUSAL.REASON });
  });

  it('gives a line back its source’s name when its own is emptied', () => {
    const named = { ...annual, description: 'Ovens' };
    expect(request(nameEdit({ line: named, name: '  ' }))).toMatchObject({ description: null });
    expect(nameEdit({ line: named, name: ' Ovens ' })).toEqual({ kind: LINE_EDIT.UNCHANGED });
  });
});
