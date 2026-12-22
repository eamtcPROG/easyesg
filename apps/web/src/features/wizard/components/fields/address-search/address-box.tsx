'use client';

import type { AddressMatch } from '@easyesg/contracts';
import { Combobox, type ComboboxOption, type ComboboxProps } from '@easyesg/ui';
import { MapPin, Search } from 'lucide-react';
import { useMessages, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { SEARCH_STANDING, isLookingUp } from '../../../tools/address-search-state';
import { addressLine, addressPlace, addressTitle } from '../../../tools/address-words';
import { ADDRESS_SEARCH_MESSAGES } from '../shared/step-messages';
import styles from '../styles/address-search.module.css';
import type { AddressSearch } from './use-address-search';

/**
 * The box an address is looked for in, and the list it is chosen from (task 292; `design_spec.md` S-07 as amended 22 Dec
 * 2026) — what a site's search and a subsidiary's registered address have in common: a match drawn as its street over
 * where that is, the three things a list with no match says, and the credit the map's data asks for beside it.
 *
 * What a choice means, and what stands around the box, is each one's own.
 */
export interface AddressBoxProps
  extends Pick<ComboboxProps, 'label' | 'labelHidden' | 'guide' | 'help' | 'placeholder' | 'clearLabel' | 'error' | 'onBlur' | 'describedBy'> {
  readonly search: AddressSearch;
  /** What this screen adds beneath the matches. */
  readonly note?: ReactNode;
  readonly onChoose: (chosen: { readonly match: AddressMatch; readonly line: string }) => void;
}

export function AddressBox({ search, note, onChoose, ...box }: AddressBoxProps) {
  const t = useTranslations(ADDRESS_SEARCH_MESSAGES);
  // A record the api's code is looked up in, which a translator call cannot take.
  const countries = useMessages().vocabulary.countries as Readonly<Record<string, string>>;
  const { state } = search;
  const countryOf = (match: AddressMatch) => countries[match.countryCode] ?? '';

  const options: ComboboxOption[] = state.matches.map((match, position) => ({
    value: String(position),
    label: addressTitle(match),
    description: addressPlace({ match, country: countryOf(match) }),
  }));
  const credited = options.length > 0;

  return (
    <Combobox
      {...box}
      icon={<Search />}
      optionIcon={<MapPin />}
      value={state.chosen === null ? '' : String(state.chosen)}
      onValueChange={(value) => {
        const position = Number(value);
        const match = state.matches[position];
        if (match === undefined) return;
        const line = addressLine({ match, country: countryOf(match) });
        search.choose({ position, text: line });
        onChoose({ match, line });
      }}
      query={state.query}
      onQueryChange={search.type}
      options={options}
      loading={isLookingUp(state)}
      loadingLabel={t('searching')}
      promptLabel={t('prompt')}
      // *Nothing found* is a verdict, so it is said only of a search that came back.
      emptyLabel={
        isLookingUp(state) ? t('searching') : state.standing === SEARCH_STANDING.UNREACHABLE ? t('unavailable') : t('none')
      }
      note={
        note || credited ? (
          <>
            {note}
            {credited ? <span className={styles.credit}>{t('credit')}</span> : null}
          </>
        ) : undefined
      }
    />
  );
}
