import { describe, expect, it } from 'vitest';
import { namedSites } from './site-names';

describe('namedSites — what S-09 calls a report’s sites', () => {
  const unnamed = (position: number) => `Amplasamentul ${position}`;

  it('calls a site by its own name, and one without by its place in the list, as B1 counts it', () => {
    // Sites 0 and 1 were removed from the report, so the two that stand are stored at 2 and 4.
    const sites = [
      { ordinal: 2, name: null },
      { ordinal: 4, name: 'Orhei' },
      { ordinal: 5, name: null },
    ];
    expect(namedSites({ sites, unnamed })).toEqual([
      { ordinal: 2, name: 'Amplasamentul 1' },
      { ordinal: 4, name: 'Orhei' },
      { ordinal: 5, name: 'Amplasamentul 3' },
    ]);
  });
});
