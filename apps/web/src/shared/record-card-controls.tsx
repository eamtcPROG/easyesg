'use client';

import { Button, BUTTON_VARIANT } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import styles from './record-card-controls.module.css';

/**
 * A record card's Controls row (task 288; `design_spec.md` §4.6) — whether anything is unsaved, then *discard* and
 * *save* at the foot's end, the save last. S-13's and S-15's.
 *
 * **Beside `RecordControls` rather than a variant of it**: S-27's record is still a column whose save stands below it,
 * its buttons at the start and its sentence after them. The words are the same, `forms.record`'s, which every record
 * says alike; `submitLabel` is for the one press that is not a save — adding an entity.
 *
 * **Save is inert until a field differs, and it takes `dirty` and `busy` rather than `formState`**, which keeps it out
 * of react-hook-form entirely.
 */
export function RecordCardControls({
  dirty,
  busy,
  submitLabel,
  onDiscardAction,
}: {
  readonly dirty: boolean;
  readonly busy: boolean;
  /** What the press does, where it makes the record rather than saves it. */
  readonly submitLabel?: string;
  readonly onDiscardAction: () => void;
}) {
  const t = useTranslations('forms.record');

  return (
    <>
      {dirty ? <p className={`t-caption ${styles.unsaved}`}>{t('unsaved')}</p> : null}
      <Button type="button" variant={BUTTON_VARIANT.SECONDARY} disabled={!dirty || busy} onClick={onDiscardAction}>
        {t('discard')}
      </Button>
      <Button type="submit" busy={busy} disabled={!dirty}>
        {submitLabel ?? t('save')}
      </Button>
    </>
  );
}
