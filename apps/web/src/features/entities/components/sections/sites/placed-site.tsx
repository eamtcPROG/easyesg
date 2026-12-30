'use client';

import type { AddressMatch } from '@easyesg/contracts';
import { useTranslations } from 'next-intl';
import { useCallback, useMemo, useState } from 'react';
import { useWatch } from 'react-hook-form';
import { SiteMap } from '@/features/location/components/map/site-map';
import { useSiteMap } from '@/features/location/components/map/use-site-map';
import { ADDRESS_SEARCH_MESSAGES } from '@/features/location/components/shared/location-messages';
import { PLACE } from '@/features/location/tools/map-view';
import { SITE_MAP } from '@/features/location/tools/site-standing';
import { formatCoordinates } from '@/lib/coordinates';
import { PLACED_FIELDS, placeNear, placeOnRecord, siteFromMatch, type PlacedFields } from '../../../tools/address-fill';
import type { CountryOption } from '../../../tools/countries';
import { EMPTY_SITE } from '../../../tools/entity-fields';
import { CHOSEN, type EntityForm } from '../../../tools/entity-form';
import { RecordAddressSearch } from '../shared/record-address-search';
import { SiteFields } from './site-fields';

/**
 * A site of the company's, found by its address and placed on a map, as B1 finds and places one (task 316;
 * `design_spec.md` S-13 as amended 30 Dec 2026).
 *
 * **Both write the record's own fields and nothing else**, so what a chosen address or a moved pin did waits for the save
 * and goes with a discard, exactly as typing does. Whatever cannot be had, the search or the map, the fields are all still
 * here.
 */
export function PlacedSite({
  form,
  index,
  title,
  countries,
}: {
  readonly form: EntityForm;
  /** The site's place in the form's collection. */
  readonly index: number;
  /** What its row calls it, which the larger map is titled by. */
  readonly title: string;
  readonly countries: readonly CountryOption[];
}) {
  const { control, setValue, getValues } = form;
  const tSearch = useTranslations(ADDRESS_SEARCH_MESSAGES);
  // The row as typed. A removed row is watched once more on its way out, when the collection no longer has it.
  const site = useWatch({ control, name: `sites.${index}` }) ?? EMPTY_SITE;
  const position = index + 1;

  // What the coordinates were as the reader began to type them. The map waits for the pair whole: *47.7612, 2* is a
  // place too, in Spain, and the map going there and back would move the field from under the typing.
  const [before, setBefore] = useState<string | null>(null);
  const placed = before ?? site.coordinates;
  const place = useMemo(() => placeOnRecord(placed), [placed]);
  const point = place.kind === PLACE.POINT ? place.point : null;
  const map = useSiteMap({ place, country: site.countryCode });
  // Said while the map is still on its way: it is there for nearly every reader, and the words would jump.
  const mapped = map.standing === SITE_MAP.DRAWN || map.standing === SITE_MAP.READING;
  const near = useCallback(() => placeNear({ sites: getValues('sites'), index }), [getValues, index]);

  const write = (fields: Partial<PlacedFields>): void => {
    setBefore(null);
    for (const field of PLACED_FIELDS) {
      const value = fields[field];
      if (value !== undefined && value !== site[field]) setValue(`sites.${index}.${field}`, value, CHOSEN);
    }
  };
  const choose = (match: AddressMatch): void => write(siteFromMatch({ site, match, countries }));

  const town = site.locality.trim();
  const line = [site.addressLine1.trim(), town].filter((part) => part !== '').join(', ');

  return (
    <SiteFields
      control={control}
      index={index}
      archived={false}
      countries={countries}
      mapped={mapped}
      onCoordinatesTyping={(typing) => setBefore(typing ? site.coordinates : null)}
      search={
        <RecordAddressSearch
          clearLabel={tSearch('clear', { position })}
          note={mapped ? tSearch('pinYourself') : undefined}
          near={near}
          onChooseAction={choose}
        />
      }
      map={
        <SiteMap
          map={map}
          site={{ position, title, address: line === '' ? null : line, point, near }}
          town={town}
          onPlace={(at) => write({ coordinates: formatCoordinates(at) })}
        />
      }
    />
  );
}
