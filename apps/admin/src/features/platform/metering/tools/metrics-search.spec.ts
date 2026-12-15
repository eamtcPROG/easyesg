import { describe, expect, it } from 'vitest';
import { metricsIsFiltered, metricsQueryString, metricsSearchFromForm, readMetricsSearch } from './metrics-search';

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
};

describe('A-06’s address (task 69)', () => {
  it('keeps a whole period and well-formed segment keys, and nothing else', () => {
    expect(readMetricsSearch({ from: '2026-04-01', to: '2026-05-31', plan: 'none', locale: 'ru', legalForm: 'srl' })).toEqual({
      from: '2026-04-01',
      to: '2026-05-31',
      plan: 'none',
      locale: 'ru',
      legalForm: 'srl',
    });
    expect(readMetricsSearch({ from: '2026-04-01', locale: 'RU!', legalForm: 7, page: 2 })).toEqual({});
    expect(readMetricsSearch({ from: '2026-13-01', to: '2026-05-31' })).toEqual({});
  });

  it('reads the filter row: an empty field narrows nothing, and one day alone is no period', () => {
    expect(metricsSearchFromForm(form({ from: '', to: '', plan: '', locale: 'ro', legalForm: '' }))).toEqual({ locale: 'ro' });
    expect(metricsSearchFromForm(form({ from: '2026-04-01', to: '', plan: '', locale: '', legalForm: '' }))).toEqual({});
  });

  it('says whether anything narrows the read, and writes the api’s query string', () => {
    expect(metricsIsFiltered({})).toBe(false);
    expect(metricsIsFiltered({ plan: 'none' })).toBe(true);
    expect(metricsQueryString({})).toBe('');
    expect(metricsQueryString({ from: '2026-04-01', to: '2026-05-31', legalForm: 'srl' })).toBe(
      '?from=2026-04-01&to=2026-05-31&legalForm=srl',
    );
  });
});
