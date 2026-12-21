'use client';

import { RecordAside, RecordAsideSection, TextLink } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { ENTITY_RECORD_MESSAGES } from '../shared/entity-messages';
import { ENTITY_PART, ENTITY_PART_HEADING } from '../shared/entity-parts';
import styles from '../styles/entities.module.css';

/**
 * The create form's side column (task 288; `design_spec.md` S-13): what the save asks for — a name and nothing else
 * (FR-17) — and the way to each part of a form taller than the window.
 *
 * **Plain links to places on this page**, so none of them asks about unsaved changes: nothing is left.
 */
export function NewEntityAside() {
  const t = useTranslations(ENTITY_RECORD_MESSAGES);

  return (
    <RecordAside>
      <RecordAsideSection id="entity-needed" heading={t('newAside.neededTitle')}>
        <p>{t('newAside.needed')}</p>
      </RecordAsideSection>
      <RecordAsideSection id="entity-parts" heading={t('newAside.partsTitle')}>
        <ul className={styles.partLinks}>
          {Object.values(ENTITY_PART).map((part) => (
            <li key={part}>
              <TextLink href={`#${part}`}>{t(ENTITY_PART_HEADING[part])}</TextLink>
            </li>
          ))}
        </ul>
      </RecordAsideSection>
    </RecordAside>
  );
}
