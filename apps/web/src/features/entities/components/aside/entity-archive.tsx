'use client';

import { Button, BUTTON_VARIANT, RecordAsideSection } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { ENTITY_RECORD_MESSAGES } from '../shared/entity-messages';

/**
 * *Archived, never deleted* (UC-55, FR-20): the action sits with the sentence that says what survives it, before the
 * consequence dialogue says it again at the point of no return (UX-69, UX-70).
 *
 * **Drawn only for a stored, active entity**: an unsaved one has nothing to archive and an archived one nothing left
 * to archive, and a section offering neither would be a refusal.
 */
export function EntityArchive({ onArchiveRequestedAction }: { readonly onArchiveRequestedAction: () => void }) {
  const t = useTranslations(`${ENTITY_RECORD_MESSAGES}.archive`);

  return (
    <RecordAsideSection
      id="entity-archive"
      heading={t('panelTitle')}
      action={
        <Button type="button" variant={BUTTON_VARIANT.DESTRUCTIVE_OUTLINED} onClick={onArchiveRequestedAction}>
          {t('action')}
        </Button>
      }
    >
      <p>{t('retained')}</p>
    </RecordAsideSection>
  );
}
