'use client';

import type { DisclosureField, DisclosureValueWrite } from '@easyesg/contracts';
import { ANSWER_MAX_LENGTH, answerIsTooLong } from '@easyesg/validation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { AddressBox } from '@/features/location/components/search/address-box';
import { useAddressSearch } from '@/features/location/components/search/use-address-search';
import styles from '@/features/location/components/styles/search.module.css';
import { SEARCH_STANDING } from '@/features/location/tools/address-search-state';
import { draftOf, storedDraftOf, writeFor } from '../../../tools/values';
import { FIELD_MESSAGES, REGISTERED_ADDRESS_MESSAGES } from '../shared/step-messages';

/**
 * A subsidiary's registered address, found or typed (task 292; `design_spec.md` S-07 as amended 22 Dec 2026).
 *
 * **The box is the field**: the standard asks for the address as one text, so a match fills it in one line and anything
 * else typed is kept as typed. It commits as every text control does — on leaving, or on the choice — and adopts an
 * answer the store served later unless the reader is typing (`DisclosureControl`'s two rules).
 *
 * **No map and nothing near**: a subsidiary is asked for no coordinates, and may be registered in any country.
 */
export function RegisteredAddress({
  field,
  describedBy,
  onCommit,
}: {
  readonly field: DisclosureField;
  readonly describedBy: string;
  readonly onCommit: (write: DisclosureValueWrite) => void;
}) {
  const t = useTranslations(REGISTERED_ADDRESS_MESSAGES);
  const tField = useTranslations(FIELD_MESSAGES);
  const server = draftOf(field);
  const [held, setHeld] = useState({ committed: storedDraftOf(field), server });
  const search = useAddressSearch({ initial: server, near: nowhere });
  const { query, standing } = search.state;

  // Adjusted during render, React's idiom for a prop that moved: adopted only while the box holds no edit of its own.
  if (server !== held.server) {
    const untouched = query === held.committed || query === held.server;
    setHeld({ committed: untouched ? server : held.committed, server });
    if (untouched) search.serve(server);
  }

  const tooLong = answerIsTooLong(query);
  const commit = (text: string) => {
    if (text === held.committed) return;
    setHeld({ ...held, committed: text });
    onCommit(writeFor(field, text === '' ? null : text));
  };

  return (
    <>
      <AddressBox
        search={search}
        label={field.label ?? tField('unnamed')}
        labelHidden
        placeholder={t('placeholder')}
        help={standing === SEARCH_STANDING.UNREACHABLE ? undefined : t('hint')}
        clearLabel={t('clear')}
        describedBy={describedBy}
        error={tooLong ? tField('tooLong', { maximum: ANSWER_MAX_LENGTH }) : undefined}
        onBlur={() => {
          if (!tooLong) commit(query.trim() === '' ? '' : query);
        }}
        onChoose={({ line }) => commit(line)}
      />
      {standing === SEARCH_STANDING.UNREACHABLE ? (
        <p className={styles.unreachable} role="status">
          {t('byHand')}
        </p>
      ) : null}
    </>
  );
}

const nowhere = () => null;
