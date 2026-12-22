import { describe, expect, it } from 'vitest';
import {
  METRICS_VIEW,
  metricsFiltersFromForm,
  metricsIsFiltered,
  metricsQueryString,
  metricsViewOf,
  readMetricsSearch,
  withMetricsFilters,
  withMetricsView,
} from './metrics-search';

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
    expect(metricsFiltersFromForm(form({ from: '', to: '', plan: '', locale: 'ro', legalForm: '' }))).toEqual({ locale: 'ro' });
    expect(metricsFiltersFromForm(form({ from: '2026-04-01', to: '', plan: '', locale: '', legalForm: '' }))).toEqual({});
  });

  it('says whether anything narrows the read, and writes the api’s query string', () => {
    expect(metricsIsFiltered({})).toBe(false);
    expect(metricsIsFiltered({ plan: 'none' })).toBe(true);
    expect(metricsQueryString({})).toBe('');
    expect(metricsQueryString({ from: '2026-04-01', to: '2026-05-31', legalForm: 'srl' })).toBe(
      '?from=2026-04-01&to=2026-05-31&legalForm=srl',
    );
  });

  it('opens on the funnel, whose view is never written, and keeps the filters from one view to the other (task 294)', () => {
    const filtered = { from: '2026-04-01', to: '2026-05-31', plan: 'none' };
    expect(readMetricsSearch({ view: 'funnel', plan: 'none' })).toEqual({ plan: 'none' });
    expect(metricsViewOf({})).toBe('funnel');
    expect(withMetricsView(filtered, METRICS_VIEW.RULES)).toEqual({ view: 'rules', ...filtered });
    expect(withMetricsView({ view: 'rules', ...filtered }, METRICS_VIEW.FUNNEL)).toEqual(filtered);
    expect(withMetricsFilters({ view: 'rules', ...filtered }, { locale: 'ru' })).toEqual({ view: 'rules', locale: 'ru' });
    expect(withMetricsFilters({ view: 'rules', ...filtered }, {})).toEqual({ view: 'rules' });
  });

  it('keeps the view out of what is read, so a tab is no second recorded read', () => {
    const rules = readMetricsSearch({ view: 'rules' });
    expect(metricsQueryString({ ...rules, plan: 'none' })).toBe('?plan=none');
    expect(metricsIsFiltered(rules)).toBe(false);
  });
});
