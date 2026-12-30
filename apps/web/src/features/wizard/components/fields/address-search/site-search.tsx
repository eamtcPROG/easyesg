'use client';

import type { AddressMatch, NearbyPoint } from '@easyesg/contracts';
import { useTranslations } from 'next-intl';
import { AddressBox } from '@/features/location/components/search/address-box';
import { useAddressSearch } from '@/features/location/components/search/use-address-search';
import { ADDRESS_SEARCH_MESSAGES } from '@/features/location/components/shared/location-messages';
import styles from '@/features/location/components/styles/search.module.css';
import { SEARCH_STANDING } from '@/features/location/tools/address-search-state';
import { SITE_MESSAGES } from '../shared/step-messages';

/**
 * A site found by its address (task 292; UC-19, `design_spec.md` S-07 as amended 22 Dec 2026): choosing a match fills the
 * card's five fields and drops the pin, which the card does with what this hands it.
 *
 * **The box is a way in, never the answer**: it opens empty beside fields already filled, holds the chosen address so the
 * reader sees what was taken, and emptying it changes no field. So a search that cannot be reached costs the reader the
 * shortcut alone, and says so.
 */
export function SiteSearch({
  position,
  mapped,
  near,
  onChoose,
}: {
  /** The site's place in the list, as its title counts. */
  readonly position: number;
  /** Whether the card has a map to put a pin on now. */
  readonly mapped: boolean;
  /** Where the company is already known to be, asked as a search leaves. */
  readonly near: () => NearbyPoint | null;
  readonly onChoose: (match: AddressMatch) => void;
}) {
  const t = useTranslations(`${SITE_MESSAGES}.search`);
  const tSearch = useTranslations(ADDRESS_SEARCH_MESSAGES);
  const search = useAddressSearch({ initial: '', near });

  return (
    <div className={styles.search}>
      <AddressBox
        search={search}
        label={t('label')}
        placeholder={tSearch('placeholder')}
        guide={mapped ? t('guide') : t('guideWithoutMap')}
        clearLabel={tSearch('clear', { position })}
        note={mapped ? tSearch('pinYourself') : undefined}
        onChoose={({ match }) => onChoose(match)}
      />
      {search.state.standing === SEARCH_STANDING.UNREACHABLE ? (
        <p className={styles.unreachable} role="status">
          {tSearch('byHand')}
        </p>
      ) : null}
    </div>
  );
}
