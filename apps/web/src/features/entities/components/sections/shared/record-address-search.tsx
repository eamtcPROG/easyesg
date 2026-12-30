'use client';

import type { AddressMatch, NearbyPoint } from '@easyesg/contracts';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { AddressBox } from '@/features/location/components/search/address-box';
import { useAddressSearch } from '@/features/location/components/search/use-address-search';
import { ADDRESS_SEARCH_MESSAGES } from '@/features/location/components/shared/location-messages';
import searchStyles from '@/features/location/components/styles/search.module.css';
import { SEARCH_STANDING } from '@/features/location/tools/address-search-state';
import { ENTITY_RECORD_MESSAGES } from '../../shared/entity-messages';
import styles from '../../styles/entities.module.css';

/**
 * An address on the company's record, found rather than typed (task 316; `design_spec.md` S-13 as amended 30 Dec 2026). In
 * `shared/` because the registered address and every site read it.
 *
 * **The box is a way in, never a field**: it is not part of the form, so nothing in it is saved, and a search that cannot
 * be reached costs the shortcut alone. The fields beneath are the record.
 *
 * What a choice does is said where the fields it fills are out of sight, on a phone; beside them it is seen.
 */
export function RecordAddressSearch({
  clearLabel,
  note,
  near,
  onChooseAction,
}: {
  /** Names what the box searches for, since the record holds several. */
  readonly clearLabel: string;
  /** What else may be done, beneath the matches. */
  readonly note?: string;
  /** Where the company is already known to be, asked as a search leaves. */
  readonly near: () => NearbyPoint | null;
  readonly onChooseAction: (match: AddressMatch) => void;
}) {
  const t = useTranslations(`${ENTITY_RECORD_MESSAGES}.addressSearch`);
  const tSearch = useTranslations(ADDRESS_SEARCH_MESSAGES);
  const helpId = useId();
  const search = useAddressSearch({ initial: '', near });
  const unreachable = search.state.standing === SEARCH_STANDING.UNREACHABLE;

  return (
    <div className={searchStyles.search}>
      <AddressBox
        search={search}
        label={t('label')}
        placeholder={tSearch('placeholder')}
        clearLabel={clearLabel}
        note={note}
        describedBy={unreachable ? undefined : helpId}
        onChoose={({ match }) => onChooseAction(match)}
      />
      {unreachable ? (
        <p className={searchStyles.unreachable} role="status">
          {tSearch('byHand')}
        </p>
      ) : (
        <p id={helpId} className={styles.findHelp}>
          {t('help')}
        </p>
      )}
    </div>
  );
}
