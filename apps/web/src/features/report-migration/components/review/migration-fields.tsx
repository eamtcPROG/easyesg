import { TAXONOMY_FIELD_CHANGE, type ReviewedField, type TaxonomyFieldChange } from '@easyesg/contracts';
import { STATUS_MEANING, StatusChip, type StatusMeaning } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { kindsPresent } from '../../tools/touched-fields';
import { MIGRATION_MESSAGES } from '../shared/migration-messages';
import styles from '../shared/migration.module.css';

/** A field with something to do about it wants a look; one that is no longer asked is over. */
const CHANGE_MEANING: Readonly<Record<TaxonomyFieldChange, StatusMeaning>> = {
  [TAXONOMY_FIELD_CHANGE.ALTERED]: STATUS_MEANING.ATTENTION,
  [TAXONOMY_FIELD_CHANGE.ADDED]: STATUS_MEANING.ATTENTION,
  [TAXONOMY_FIELD_CHANGE.REMOVED]: STATUS_MEANING.INACTIVE,
};

/**
 * The fields the new version touches (task 67.20; 182/40), each by its label and its kind of change, over what to do
 * about each kind that is here (task 291) — the api names them in the reader's language and leaves off any it cannot name.
 */
export function MigrationFields({ fields }: { readonly fields: readonly ReviewedField[] }) {
  const t = useTranslations(MIGRATION_MESSAGES);
  return (
    <div className={styles.block}>
      <div>
        <h2 className={styles.blockTitle}>{t('fields.title')}</h2>
        {fields.length === 0 ? (
          <p className={styles.hint}>{t('fields.none')}</p>
        ) : (
          kindsPresent(fields).map((kind) => (
            <p key={kind} className={styles.hint}>
              {t(`fields.toDo.${kind}`)}
            </p>
          ))
        )}
      </div>
      {fields.length === 0 ? null : (
        <ul className={styles.fields} aria-label={t('fields.title')}>
          {fields.map((field) => (
            <li key={`${field.change}/${field.label}`} className={styles.field}>
              <span className={styles.fieldName}>{field.label}</span>
              <StatusChip meaning={CHANGE_MEANING[field.change]}>{t(`fields.change.${field.change}`)}</StatusChip>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
