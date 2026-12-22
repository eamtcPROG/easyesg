import { describe, expect, it } from 'vitest';
import { omissionCount } from './omission-count';

const page = (data: Record<string, string>): HTMLElement => {
  const element = document.createElement('section');
  Object.assign(element.dataset, data);
  return element;
};

describe('the omissions the document counts (task 291)', () => {
  it('reads both counts from the page', () => {
    expect(omissionCount(page({ omitted: '1', unresolved: '2' }))).toEqual({ omitted: 1, unresolved: 2 });
  });

  it('keeps no check apart from no finding', () => {
    expect(omissionCount(page({ omitted: '0' }))).toEqual({ omitted: 0, unresolved: null });
    expect(omissionCount(page({ omitted: '0', unresolved: '0' }))).toEqual({ omitted: 0, unresolved: 0 });
  });

  it('counts nothing where the page is absent or states no number', () => {
    expect(omissionCount(null)).toBeNull();
    expect(omissionCount(page({}))).toBeNull();
    expect(omissionCount(page({ omitted: 'many' }))).toBeNull();
  });
});
