import { describe, expect, it } from 'vitest';
import { siteRow } from '@/test/site-fixture';
import { siteFieldsOf, type SiteFields } from './site-fields';
import { siteNameOf } from './site-name';
import { TYPED_AXIS } from './typed-axis';

const site = (...row: Parameters<typeof siteRow>): SiteFields => {
  const fields = siteFieldsOf({ axis: TYPED_AXIS.SITE, fields: siteRow(...row) });
  if (fields === null) throw new Error('not a site');
  return fields;
};

/** What a site's card calls it (task 292). */
describe('siteNameOf', () => {
  it('is the company’s own name for it, where its record gave one', () => {
    const served = site({ ADDRESS: 'Strada Gării 8', CITY: 'Orhei' }, { dimensionLabel: 'Brutărie și birouri' });
    expect(siteNameOf({ served, held: served })).toBe('Brutărie și birouri');
  });

  it('stays the company’s own name when the address is corrected, as it reads after a reload', () => {
    const served = site({ ADDRESS: 'Strada Gării 8', CITY: 'Orhei' }, { dimensionLabel: 'Brutărie și birouri' });
    const held = site({ ADDRESS: 'Strada Independenței 12', CITY: 'Bălți' }, { dimensionLabel: 'Brutărie și birouri' });
    expect(siteNameOf({ served, held })).toBe('Brutărie și birouri');
  });

  it('is the address as soon as another is given, where the old one is what it was called', () => {
    const served = site({ ADDRESS: 'Strada Gării 8', CITY: 'Orhei' }, { dimensionLabel: 'Strada Gării 8' });
    const held = site({ ADDRESS: 'Strada Independenței 12', CITY: 'Bălți' }, { dimensionLabel: 'Strada Gării 8' });
    expect(siteNameOf({ served, held })).toBe('Strada Independenței 12');
  });

  it('is the town where there is no street, and nothing where nobody has said', () => {
    expect(siteNameOf({ served: site(), held: site({ CITY: 'Costești' }) })).toBe('Costești');
    expect(siteNameOf({ served: site(), held: site() })).toBeNull();
  });
});
