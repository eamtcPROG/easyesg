'use client';

import type { AddressMatch, DisclosureField, NearbyPoint } from '@easyesg/contracts';
import { COLUMNS_OF, FieldColumns, Fieldset } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { memo, useCallback, useMemo, type ReactNode } from 'react';
import { SiteMap } from '@/features/location/components/map/site-map';
import { useSiteMap } from '@/features/location/components/map/use-site-map';
import { PLACE, nearestOtherPoint, placeOf } from '@/features/location/tools/map-view';
import { SITE_MAP } from '@/features/location/tools/site-standing';
import { heldAnswerIn } from '../../../tools/held-answer';
import type { PriorValue } from '../../../tools/comparatives';
import { countryCodeOf } from '../../../tools/country-member';
import { siteFieldList, type SiteFields } from '../../../tools/site-fields';
import { writesForMatch, writesForPoint } from '../../../tools/site-fill';
import { sharedProvenance } from '../../../tools/site-foot';
import { siteNameOf } from '../../../tools/site-name';
import { draftOf } from '../../../tools/values';
import { useAutosaveActions, useAutosaveNow } from '../../providers/autosave-context';
import { SiteSearch } from '../address-search/site-search';
import { useHeldAnswer } from '../field/use-held-answer';
import { groupLegend } from '../shared/group-legend';
import { GROUP_MESSAGES, SITE_MESSAGES } from '../shared/step-messages';
import siteStyles from '../styles/site.module.css';
import styles from '../styles/step.module.css';
import { SiteField } from './site-field';
import { SiteFoot } from './site-foot';

/**
 * One of B1's sites, as one card (tasks 292, 315; UC-19, `design_spec.md` S-07 as amended 30 Dec 2026): found by its address,
 * placed on a map, and answered in the standard's five fields, any of which may be typed instead.
 *
 * **The fields are the answer and the rest is a way to fill them.** A chosen address and a moved pin send the writes
 * their fields' own controls would have (`tools/site-fill.ts`), so there is no address or place held beside the report —
 * and where the search or the map cannot be had, nothing that is asked is missing.
 *
 * **The five are read here as they stand now** — answered a moment ago, unsent or stored — because three things follow
 * them: the pin, the title and what the foot says of all of them.
 */
export const SiteCard = memo(function SiteCard({
  reportId,
  entityId,
  site,
  places,
  position,
  priorValues,
  children,
}: {
  readonly reportId: string;
  readonly entityId: string;
  readonly site: SiteFields;
  /** Every site's coordinates field in the list's order, this one's among them — where the company is known to be. */
  readonly places: readonly DisclosureField[];
  /** This site's place in the list, as its title counts it. */
  readonly position: number;
  readonly priorValues: ReadonlyMap<string, PriorValue>;
  /** The row's foot: *Remove*, and *Add a site* beneath the last of them. */
  readonly children?: ReactNode;
}) {
  const t = useTranslations(SITE_MESSAGES);
  const tGroup = useTranslations(GROUP_MESSAGES);
  const { change } = useAutosaveActions();
  const now = useAutosaveNow();

  const address = useHeldAnswer(site.address);
  const postalCode = useHeldAnswer(site.postalCode);
  const city = useHeldAnswer(site.city);
  const country = useHeldAnswer(site.country);
  const coordinates = useHeldAnswer(site.coordinates);
  const held = useMemo<SiteFields>(
    () => ({ address, postalCode, city, country, coordinates }),
    [address, postalCode, city, country, coordinates],
  );
  const fields = useMemo(() => siteFieldList(held), [held]);
  const place = useMemo(() => placeOf(draftOf(coordinates)), [coordinates]);
  const point = place.kind === PLACE.POINT ? place.point : null;
  const map = useSiteMap({ place, country: countryCodeOf(draftOf(country)) });
  // Said of the site while its map is still on the way: it is there for nearly every reader, and the words would jump.
  const mapped = map.standing === SITE_MAP.DRAWN || map.standing === SITE_MAP.READING;
  const provenance = sharedProvenance(fields);
  const { ordinal } = site.coordinates;

  /** Where to look first: the site itself, else the nearest one answered in the list. Asked at the act, not followed. */
  const near = useCallback((): NearbyPoint | null => {
    const points = places.map((field) => {
      const there = placeOf(draftOf(heldAnswerIn(now(), field)));
      return there.kind === PLACE.POINT ? there.point : null;
    });
    const own = places.findIndex((field) => field.ordinal === ordinal);
    return points[own] ?? nearestOtherPoint({ points, position: own });
  }, [now, places, ordinal]);

  const choose = (match: AddressMatch) => writesForMatch({ site: held, match }).forEach(change);
  const put = (at: NearbyPoint) => writesForPoint({ site: held, point: at }).forEach(change);

  const saysProvenance = provenance === null;
  const legend = groupLegend(tGroup, {
    name: tGroup('names.IdentifierOfSiteTypedAxis'),
    position,
    given: siteNameOf({ served: site, held }),
  });
  const town = draftOf(city);
  const line = [draftOf(address), town].filter((part) => part !== '').join(', ');
  return (
    <Fieldset className={styles.group} legend={legend}>
      <div className={siteStyles.card}>
        <SiteSearch position={position} mapped={mapped} near={near} onChoose={choose} />
        <SiteMap
          map={map}
          site={{ position, title: legend, address: line === '' ? null : line, point, near }}
          town={town}
          onPlace={put}
        />
        <FieldColumns of={COLUMNS_OF.ADDRESS}>
          {/* The address keeps its help, since it asks for more than a street; the other three name themselves. */}
          <SiteField field={address} help={address.help} note={null} saysProvenance={saysProvenance} />
          <SiteField field={postalCode} help={null} note={null} saysProvenance={saysProvenance} />
          <SiteField field={city} help={null} note={null} saysProvenance={saysProvenance} />
          <SiteField field={country} help={null} note={null} saysProvenance={saysProvenance} />
          <SiteField
            field={coordinates}
            help={mapped ? null : coordinates.help}
            note={mapped ? t('coordinatesFromPin') : null}
            saysProvenance={saysProvenance}
          />
        </FieldColumns>
        <SiteFoot
          reportId={reportId}
          entityId={entityId}
          fields={fields}
          provenance={provenance}
          priorValues={priorValues}
        />
      </div>
      {children}
    </Fieldset>
  );
});
