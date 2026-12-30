'use client';

import { RecordFields, RecordSection } from '@easyesg/ui';
import type { AddressMatch } from '@easyesg/contracts';
import { FormTextField } from '@easyesg/ui/forms';
import { useTranslations } from 'next-intl';
import { REGISTERED_FIELDS, registeredFromMatch } from '../../../tools/address-fill';
import { CHOSEN, type EntityForm } from '../../../tools/entity-form';
import { ENTITY_RECORD_MESSAGES } from '../../shared/entity-messages';
import { ENTITY_PART, ENTITY_PART_HEADING } from '../../shared/entity-parts';
import styles from '../../styles/entities.module.css';
import { RecordAddressSearch } from '../shared/record-address-search';

/** A registered address says where a company is on paper; its sites may be anywhere, so nothing is looked for near it. */
const nowhere = () => null;

/**
 * The company's registered address, as the state register holds it (FR-17 as amended) — S-15's until task 177 moved it
 * here with the rest of what a report prints; the organization is the account, and a group's companies each have
 * their own address.
 *
 * **Four free-text fields and no structure beyond the `autoComplete` tokens.** The platform operates across
 * jurisdictions whose address shapes differ, and a form that imposed one would refuse a correct entry somewhere; the
 * tokens let a browser fill it without this screen deciding what a locality is. **In two pairs**, the lines together
 * and the town beside its postal code, as every card's fields sit where it has room.
 *
 * **Found by a search above them, with no map** (task 316): a register holds an address and no place, and nothing asks
 * for its coordinates.
 *
 * **Every rule here is a length, which is the line `apps/web/CLAUDE.md` draws**: the column widths, which the API
 * refuses past regardless — the message arrives before the round trip, not instead of it. `address.lineTooLong` is
 * shared by both lines deliberately, and the summary links each occurrence to its own control (UX-111).
 */
export function AddressSection({ form, archived }: { readonly form: EntityForm; readonly archived: boolean }) {
  const { control, getValues, setValue } = form;
  const t = useTranslations(ENTITY_RECORD_MESSAGES);

  const choose = (match: AddressMatch): void => {
    const held = getValues();
    const filled = registeredFromMatch({ held, match });
    for (const field of REGISTERED_FIELDS) {
      if (filled[field] !== held[field]) setValue(field, filled[field], CHOSEN);
    }
  };

  return (
    <RecordSection id={ENTITY_PART.ADDRESS} heading={t(ENTITY_PART_HEADING[ENTITY_PART.ADDRESS])} description={t('address.lede')}>
      <div className={styles.registered}>
        {archived ? null : (
          <RecordAddressSearch clearLabel={t('address.clearSearch')} near={nowhere} onChooseAction={choose} />
        )}
        <RecordFields>
          <FormTextField
            control={control}
            name="registeredAddressLine1"
            label={t('address.line1')}
            autoComplete="address-line1"
            disabled={archived}
            rules={{ maxLength: { value: 200, message: t('address.lineTooLong') } }}
          />
          <FormTextField
            control={control}
            name="registeredAddressLine2"
            label={t('address.line2')}
            autoComplete="address-line2"
            disabled={archived}
            rules={{ maxLength: { value: 200, message: t('address.lineTooLong') } }}
          />
          <FormTextField
            control={control}
            name="registeredLocality"
            label={t('address.locality')}
            autoComplete="address-level2"
            disabled={archived}
            rules={{ maxLength: { value: 120, message: t('address.localityTooLong') } }}
          />
          <FormTextField
            control={control}
            name="registeredPostalCode"
            label={t('address.postalCode')}
            autoComplete="postal-code"
            disabled={archived}
            rules={{ maxLength: { value: 20, message: t('address.postalCodeTooLong') } }}
          />
        </RecordFields>
      </div>
    </RecordSection>
  );
}
