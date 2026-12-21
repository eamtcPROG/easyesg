'use client';

import { RecordFieldHelp, RecordFields } from '@easyesg/ui';
import { FormSelect, FormTextField } from '@easyesg/ui/forms';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import type { Control } from 'react-hook-form';
import { COORDINATES, parseCoordinates } from '../../../tools/coordinates';
import type { CountryOption } from '../../../tools/countries';
import type { EntityFields } from '../../../tools/entity-fields';
import { ENTITY_RECORD_MESSAGES } from '../../shared/entity-messages';
import styles from '../../styles/entities.module.css';

/**
 * One site, whole (task 180.1; `design_spec.md` S-13's amendment of 30 Sep 2026): the six facts B1 publishes for it. In
 * three lines, as the review's board groups them — what it is called and where, then its town, code and country, then
 * the coordinates with what they are for beside them, since B5's biodiversity questions are decided from them
 * (BR-APP-3).
 *
 * The coordinates are one field, typed as a map copies them, and a save is refused while they are not a pair;
 * `coordinates.ts` owns what a pair is.
 */
export function SiteFields({
  control,
  index,
  archived,
  countries,
}: {
  readonly control: Control<EntityFields>;
  /** The site's place in the form's collection, which its fields are registered under. */
  readonly index: number;
  readonly archived: boolean;
  readonly countries: readonly CountryOption[];
}) {
  const t = useTranslations(`${ENTITY_RECORD_MESSAGES}.sites`);
  const coordinatesHelpId = useId();

  return (
    <>
      <RecordFields>
        <FormTextField
          control={control}
          name={`sites.${index}.name`}
          label={t('name')}
          disabled={archived}
          rules={{ required: t('nameRequired') }}
        />
        <FormTextField
          control={control}
          name={`sites.${index}.addressLine1`}
          label={t('address')}
          disabled={archived}
        />
      </RecordFields>
      <div className={styles.threeFields}>
        <FormTextField
          control={control}
          name={`sites.${index}.locality`}
          label={t('locality')}
          disabled={archived}
        />
        <FormTextField
          control={control}
          name={`sites.${index}.postalCode`}
          label={t('postalCode')}
          disabled={archived}
        />
        <FormSelect
          control={control}
          name={`sites.${index}.countryCode`}
          label={t('country')}
          placeholder={t('countryPlaceholder')}
          disabled={archived}
          options={countries}
        />
      </div>
      <RecordFields>
        <FormTextField
          control={control}
          name={`sites.${index}.coordinates`}
          label={t('coordinates')}
          aria-describedby={coordinatesHelpId}
          disabled={archived}
          rules={{
            validate: (value) => parseCoordinates(value).kind !== COORDINATES.INVALID || t('coordinatesInvalid'),
          }}
        />
        <RecordFieldHelp id={coordinatesHelpId}>{t('coordinatesHelp')}</RecordFieldHelp>
      </RecordFields>
    </>
  );
}
