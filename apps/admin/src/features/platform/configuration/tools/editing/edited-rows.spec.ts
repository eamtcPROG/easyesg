import { describe, expect, it } from 'vitest';
import { ROW_CHANGE, changedRows, editedRows, eitherHalf, keptItems, placedBy } from './edited-rows';

const same = (a: string, b: string) => a.trim() === b.trim();
const base = [
  { id: 'a', value: 'one' },
  { id: 'b', value: 'two' },
  { id: 'c', value: 'three' },
];

describe('editedRows', () => {
  it('says what became of each row, in the order in force and then what was added', () => {
    const rows = editedRows({
      base,
      items: [
        { id: 'new', value: 'four' },
        { id: 'c', value: 'three ' },
        { id: 'a', value: 'uno' },
      ],
      same,
    });

    expect(rows).toEqual([
      { id: 'a', base: 'one', value: 'uno', change: ROW_CHANGE.CHANGED },
      { id: 'b', base: 'two', value: null, change: ROW_CHANGE.REMOVED },
      { id: 'c', base: 'three', value: 'three ', change: ROW_CHANGE.NONE },
      { id: 'new', base: null, value: 'four', change: ROW_CHANGE.ADDED },
    ]);
    expect(changedRows(rows)).toBe(3);
    expect(keptItems(rows).map((item) => item.id)).toEqual(['a', 'c', 'new']);
  });

  it('counts a change typed back as none', () => {
    expect(changedRows(editedRows({ base, items: base, same }))).toBe(0);
  });

  it('names a row taken out by what it was', () => {
    expect(placedBy({ base: 'two', value: null })).toBe('two');
    expect(placedBy({ base: 'one', value: 'uno' })).toBe('one');
    expect(placedBy({ base: null, value: 'uno' })).toBe('uno');
    expect(eitherHalf({ base: 'one', value: 'uno' }, (value) => value === 'uno')).toBe(true);
    expect(eitherHalf({ base: 'one', value: null }, (value) => value === 'uno')).toBe(false);
  });
});
