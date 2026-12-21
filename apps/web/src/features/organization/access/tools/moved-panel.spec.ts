import { describe, expect, it } from 'vitest';
import { movedPanelHref } from './moved-panel';

/**
 * The addresses S-16's dialogues had while it was one screen, literals on purpose: they stand in notices already raised
 * and in emails already sent, which nothing can rewrite.
 */
describe('movedPanelHref (task 289)', () => {
  const from = (query: string) => movedPanelHref(new URLSearchParams(query));

  it.each([
    ['panel=review&relationship=r-1', '/organization/users/advisors?panel=review&relationship=r-1'],
    ['panel=code', '/organization/users/advisors?panel=code'],
    ['panel=change&relationship=r-1', '/organization/users/advisors/r-1?panel=change'],
    ['panel=revoke&relationship=r-1', '/organization/users/advisors/r-1?panel=revoke'],
    ['panel=monitor-review&relationship=r-1', '/organization/users/monitoring?panel=monitor-review&relationship=r-1'],
    ['panel=monitor-revoke&relationship=r-1', '/organization/users/monitoring/r-1?panel=monitor-revoke'],
    // The request says nothing of whose it is, so the reader finds it from the list.
    ['panel=monitor-name&request=q-1', '/organization/users/monitoring'],
    ['panel=monitor-unname&request=q-1', '/organization/users/monitoring'],
  ])('leads %s to %s', (old, now) => {
    expect(from(old)).toBe(now);
  });

  it('leads to the list where a page’s dialogue names no relationship', () => {
    expect(from('panel=revoke')).toBe('/organization/users/advisors');
    expect(from('panel=monitor-revoke&relationship=')).toBe('/organization/users/monitoring');
  });

  it('leaves People’s own dialogues, and an address with none, where they are', () => {
    for (const query of ['', 'role=editor&page=2', 'panel=invite', 'panel=remind&person=m-1', 'panel=role&person=m-1', 'panel=clients&person=a-1', 'panel=unknown']) {
      expect(from(query)).toBeNull();
    }
  });
});
