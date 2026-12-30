'use client';

import { FormSelect, FormTextField } from '@easyesg/ui/forms';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import type { Control } from 'react-hook-form';
import { COORDINATES, parseCoordinates } from '@/lib/coordinates';
import type { CountryOption } from '../../../tools/countries';
import type { EntityFields } from '../../../tools/entity-fields';
import { ENTITY_RECORD_MESSAGES } from '../../shared/entity-messages';
import styles from '../../styles/entities.module.css';

/**
 * One site's fields, whole (tasks 180.1, 316; `design_spec.md` S-13 as amended 30 Dec 2026): what it is called, and the five
 * facts B1 publishes for it, with a place among them for the search and the map that fill them (`placed-site.tsx`). An
 * archived company's site has neither and is these fields alone.
 *
 * **In the order they are read on a phone** — its name, the search, the map, the address, the coordinates — and beside
 * one another where the card has the room, the map level with what is typed.
 *
 * The coordinates are one field, typed as a map copies them, and a save is refused while they are not a pair;
 * `coordinates.ts` owns what a pair is.
 */
export function SiteFields({
  control,
  index,
  archived,
  countries,
  mapped = false,
  onCoordinatesTyping,
  search = null,
  map = null,
}: {
  readonly control: Control<EntityFields>;
  /** The site's place in the form's collection, which its fields are registered under. */
  readonly index: number;
  readonly archived: boolean;
  readonly countries: readonly CountryOption[];
  /** Whether there is a map to put a pin on, which is what fills the coordinates; with none the field says how to type them. */
  readonly mapped?: boolean;
  /** The reader has begun, or finished, typing the coordinates. */
  readonly onCoordinatesTyping?: (typing: boolean) => void;
  readonly search?: ReactNode;
  readonly map?: ReactNode;
}) {
  const t = useTranslations(`${ENTITY_RECORD_MESSAGES}.sites`);

  return (
    <div className={styles.site} data-placed={map !== null || undefined} data-mapped={mapped || undefined}>
      <div className={styles.siteNamed}>
        <FormTextField
          control={control}
          name={`sites.${index}.name`}
          label={t('name')}
          disabled={archived}
          rules={{ required: t('nameRequired') }}
        />
        {search}
      </div>
      {map === null ? null : <div className={styles.siteMap}>{map}</div>}
      <div className={styles.siteAddress}>
        <FormTextField control={control} name={`sites.${index}.addressLine1`} label={t('address')} disabled={archived} />
        <div className={styles.sitePair}>
          <FormTextField control={control} name={`sites.${index}.locality`} label={t('locality')} disabled={archived} />
          <FormTextField control={control} name={`sites.${index}.postalCode`} label={t('postalCode')} disabled={archived} />
        </div>
        <FormSelect
          control={control}
          name={`sites.${index}.countryCode`}
          label={t('country')}
          placeholder={t('countryPlaceholder')}
          disabled={archived}
          options={countries}
        />
      </div>
      <div
        className={styles.siteCoordinates}
        onFocus={() => onCoordinatesTyping?.(true)}
        onBlur={() => onCoordinatesTyping?.(false)}
      >
        <FormTextField
          control={control}
          name={`sites.${index}.coordinates`}
          label={t('coordinates')}
          help={t(mapped ? 'coordinatesWhy' : 'coordinatesHelp')}
          disabled={archived}
          rules={{
            validate: (value) => parseCoordinates(value).kind !== COORDINATES.INVALID || t('coordinatesInvalid'),
          }}
        />
      </div>
    </div>
  );
}
