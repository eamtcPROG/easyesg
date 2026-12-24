import { GHG_SCOPE } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { SOURCE_KIND, sourceKind } from './source-kind';

describe('sourceKind (task 291)', () => {
  it('reads electricity off the scope, whatever the source is called', () => {
    expect(sourceKind({ sourceKey: 'published_later', source: { ghgScope: GHG_SCOPE.SCOPE_2_LOCATION_BASED } })).toBe(
      SOURCE_KIND.ELECTRICITY,
    );
  });

  it('tells a vehicle’s fuel from one burned on site', () => {
    const source = { ghgScope: GHG_SCOPE.SCOPE_1 };
    expect(sourceKind({ sourceKey: 'diesel_road', source })).toBe(SOURCE_KIND.VEHICLE);
    expect(sourceKind({ sourceKey: 'diesel', source })).toBe(SOURCE_KIND.FUEL);
  });

  it('draws a source the set no longer carries as a fuel rather than nothing', () => {
    expect(sourceKind({ sourceKey: 'withdrawn', source: undefined })).toBe(SOURCE_KIND.FUEL);
  });
});
