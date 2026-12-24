import { describe, expect, it } from 'vitest';
import { siteField, siteRow } from '@/test/site-fixture';
import { siteFieldsOf } from './site-fields';
import { TYPED_AXIS } from './typed-axis';

/** Which rows are drawn as a site's card (task 292): a site's five questions, all of them and nothing else. */
describe('siteFieldsOf', () => {
  it('reads a site’s five questions by what each asks', () => {
    const site = siteFieldsOf({ axis: TYPED_AXIS.SITE, fields: siteRow({ CITY: 'Bălți' }) });

    expect(site?.city.valueText).toBe('Bălți');
    expect(site?.address.elementKey).toBe('AddressOfSite');
    expect(site?.coordinates.elementKey).toBe('GPSLocationOfSite');
  });

  it('is none of another axis’s rows', () => {
    expect(siteFieldsOf({ axis: TYPED_AXIS.SUBSIDIARY, fields: siteRow() })).toBeNull();
  });

  it('is none of a row missing one of the five, so nothing is asked by a card that cannot ask all of it', () => {
    expect(siteFieldsOf({ axis: TYPED_AXIS.SITE, fields: siteRow().slice(1) })).toBeNull();
  });

  it('is none of a row holding a sixth question, which the card would leave out in silence', () => {
    const fields = [...siteRow(), siteField({ elementKey: 'AreaOfSite' })];
    expect(siteFieldsOf({ axis: TYPED_AXIS.SITE, fields })).toBeNull();
  });

  it('is none of a row one of whose questions does not apply: its kept answer is the ordinary drawing’s to show', () => {
    expect(siteFieldsOf({ axis: TYPED_AXIS.SITE, fields: siteRow({}, { applicable: false }) })).toBeNull();
  });
});
