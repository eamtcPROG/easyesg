'use client';

import { RecordSection } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { defaultCountry, type CountryOption } from '../../../tools/countries';
import { EMPTY_SITE } from '../../../tools/entity-fields';
import type { EntityForm } from '../../../tools/entity-form';
import { ENTITY_RECORD_MESSAGES } from '../../shared/entity-messages';
import { ENTITY_PART } from '../../shared/entity-parts';
import styles from '../../styles/entities.module.css';
import { EditableRow } from '../shared/editable-row';
import { RemovedRow } from '../shared/removed-row';
import { RowList } from '../shared/row-list';
import { ROW_COLLECTION, useRemovableRows } from '../shared/use-removable-rows';
import { PlacedSite } from './placed-site';
import { SiteFields } from './site-fields';

/**
 * The sites (FR-17): a whole-collection save, so the list is held and sent as it stands — a row removed stays on screen
 * with its undo until then (28 Sep 2026). The heading counts the sites the save will keep.
 *
 * A new site starts in the organization's own country. What a row asks is `SiteFields`', and how it is filled is
 * `PlacedSite`'s, which an archived company's is not.
 */
export function SitesSection({
  form,
  archived,
  countries,
}: {
  readonly form: EntityForm;
  readonly archived: boolean;
  readonly countries: readonly CountryOption[];
}) {
  const t = useTranslations(`${ENTITY_RECORD_MESSAGES}.sites`);
  const sites = useRemovableRows({
    control: form.control,
    name: ROW_COLLECTION.SITES,
    blank: { ...EMPTY_SITE, countryCode: defaultCountry(countries) },
  });
  const kept = sites.entries.filter((entry) => !entry.removed).length;

  return (
    <RecordSection
      id={ENTITY_PART.SITES}
      heading={
        <span className={styles.counted}>
          {t('heading')} <span className={styles.count}>{kept}</span>
        </span>
      }
      description={t('lede')}
    >
      <RowList
        count={sites.entries.length}
        empty={t('none')}
        addLabel={t('add')}
        addButton={sites.addButton}
        readOnly={archived}
        onAddAction={sites.add}
      >
        {sites.entries.map((entry, index) => {
          const site = entry.name.trim() || t('site', { position: index + 1 });

          return entry.removed ? (
            <RemovedRow
              key={entry.key}
              sentence={t('removed', { site })}
              onRestoreAction={() => sites.restoreAt(index)}
            />
          ) : (
            <EditableRow
              key={entry.key}
              name={site}
              removeLabel={t('remove', { site })}
              readOnly={archived}
              onRemoveAction={() => sites.removeAt(index)}
            >
              {archived ? (
                <SiteFields control={form.control} index={index} archived countries={countries} />
              ) : (
                <PlacedSite form={form} index={index} title={site} countries={countries} />
              )}
            </EditableRow>
          );
        })}
      </RowList>
    </RecordSection>
  );
}
