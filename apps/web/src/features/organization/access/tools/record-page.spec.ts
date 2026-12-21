import { describe, expect, it } from 'vitest';
import { readRecordPage, recordPageQuery } from './record-page';
import { readSupportAccessView, supportAccessViewQuery } from './support-access-view';

describe('a record’s page in the address (task 289)', () => {
  it('reads the page named, and the first for anything that is not one', () => {
    expect(readRecordPage({ page: '3' })).toBe(3);
    expect(readRecordPage({ page: ['2', '5'] })).toBe(2);
    for (const page of [undefined, '', '0', '-1', 'two']) expect(readRecordPage({ page })).toBe(1);
  });

  it('writes nothing for the first page, so it and the bare address are one', () => {
    expect(recordPageQuery(1)).toBe('');
    expect(recordPageQuery(4)).toBe('page=4');
  });
});

describe('Support access’ view (task 289; UX-141)', () => {
  it('reads an offered size, and the default for any other', () => {
    expect(readSupportAccessView({ page: '2', onpage: '50' })).toEqual({ page: 2, pageSize: 50 });
    expect(readSupportAccessView({ onpage: '7' })).toEqual({ page: 1, pageSize: 25 });
  });

  it('round-trips a view and writes nothing for the default', () => {
    expect(supportAccessViewQuery({ page: 1, pageSize: 25 })).toBe('');
    expect(supportAccessViewQuery({ page: 3, pageSize: 100 })).toBe('page=3&onpage=100');
  });
});
