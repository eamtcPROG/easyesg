import { TaxonomyRegistryService } from '@api/modules/platform/taxonomy/services/taxonomy-registry.service';
import { readSeedEntries, seedConfigurationStore } from '@api/testing/seed-configuration-store';
import { siteAxisElements, siteRows } from './site-rows';

describe('a report’s B1 site rows', () => {
  describe('siteAxisElements', () => {
    const registry = new TaxonomyRegistryService(seedConfigurationStore(readSeedEntries()));

    // Against both shipped versions, because the elements are EFRAG's and a release could move them.
    it.each(['2026-05-01', '2026-02-01'])('finds B1’s five and B5’s three at %s', (version) => {
      const registered = registry.taxonomy({ standard: 'vsme', version });
      expect(registered).not.toBeNull();
      expect([...siteAxisElements(registered!)].sort()).toEqual([
        'AddressOfSite',
        'AreaOfSiteInBiodiversitySensitiveArea',
        'CityOfSite',
        'CountryOfSite',
        'GPSLocationOfSite',
        'PostalCodeOfSite',
        'SiteLocatedInABiodiversitySensitiveArea',
        'SiteLocatedNearABiodiversitySensitiveArea',
      ]);
    });

    it('answers none for a version with no site address', () => {
      expect(siteAxisElements({ standard: 'vsme', version: 'x', modules: [], elements: [], enumerations: [] })).toEqual([]);
    });
  });

  describe('siteRows', () => {
    const NONE = { elements: ['AddressOfSite', 'CityOfSite'], stored: [], snapshotSites: 0, withLines: [] };

    it('counts each site the snapshot holds, before anyone answers it', () => {
      expect([...siteRows({ ...NONE, snapshotSites: 2 })]).toEqual([0, 1]);
    });

    it('adds a site the reporter added beyond the snapshot', () => {
      const stored = [{ elementKey: 'CityOfSite', ordinal: 2, answered: true }];
      expect([...siteRows({ ...NONE, stored, snapshotSites: 2 })]).toEqual([0, 1, 2]);
    });

    it('holds no row for a report with no site at all', () => {
      expect(siteRows(NONE).size).toBe(0);
    });

    it('holds no row for a site the reporter removed, the record’s included (task 313)', () => {
      const stored = NONE.elements.flatMap((elementKey) => [
        { elementKey, ordinal: 0, answered: false },
        { elementKey, ordinal: 2, answered: false },
      ]);
      expect([...siteRows({ ...NONE, stored, snapshotSites: 2 })]).toEqual([1]);
    });

    it('keeps an emptied site its lines still belong to (task 313)', () => {
      const stored = [{ elementKey: 'CityOfSite', ordinal: 1, answered: false }];
      expect([...siteRows({ ...NONE, stored, withLines: [1] })]).toEqual([1]);
    });
  });
});
