'use client';

import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { SUPPORT_ATTACHMENT_ACCEPT, supportAttachmentSize } from '@easyesg/validation';
import { useTranslations } from 'next-intl';
import { useId, useRef, type ChangeEvent } from 'react';
import { withChosen, type AttachRefusal } from '../../tools/contact-files';
import { weighFile, type HeldFile } from '../../tools/weigh-file';
import { CONTACT_MESSAGES } from '../shared/contact-messages';
import styles from '../shared/contact.module.css';

/** The files S-34 holds and the last one it refused — one value, since a choice writes both. */
export interface AttachedFiles {
  readonly held: readonly HeldFile[];
  readonly refused: { readonly name: string; readonly why: AttachRefusal } | null;
}

export const NO_ATTACHED_FILES: AttachedFiles = { held: [], refused: null };

/**
 * S-34's *Attach a file* (task 237; `design_spec.md` S-34, artboard 04): the hint and a secondary action on one row, each
 * held file a row beneath — its name, its size and *remove*. **The action opens the system's chooser through a hidden
 * input**, so the control is the inventory's button and the input never takes focus; a file the bytes say is no admitted
 * kind, a sixth or one past 20 MB is named in an alert and skipped, the rest of the choice added. A member's only: the
 * form renders it for a signed-in reader.
 *
 * The update is functional because weighing is asynchronous: a second choice made while the first is read must add to
 * what the first added, not to what was held before it.
 */
export function AttachFiles({
  attached,
  update,
}: {
  readonly attached: AttachedFiles;
  readonly update: (next: (current: AttachedFiles) => AttachedFiles) => void;
}) {
  const t = useTranslations(`${CONTACT_MESSAGES}.attach`);
  const chooser = useRef<HTMLInputElement>(null);
  const hintId = useId();

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const files = [...(input.files ?? [])];
    // Cleared so the same file can be chosen again once removed.
    input.value = '';
    if (files.length === 0) return;
    const chosen = await Promise.all(files.map((file) => weighFile({ file, id: crypto.randomUUID() })));
    update((current) => withChosen({ held: current.held, chosen }));
  };

  const remove = (id: string) =>
    update((current) => ({ held: current.held.filter((file) => file.id !== id), refused: null }));

  return (
    <div className={styles.attach}>
      <div className={styles.attachRow}>
        <p id={hintId} className={styles.hint}>
          {t('hint')}
        </p>
        <input
          ref={chooser}
          type="file"
          multiple
          accept={SUPPORT_ATTACHMENT_ACCEPT}
          className={styles.attachInput}
          tabIndex={-1}
          aria-hidden
          onChange={(event) => void choose(event)}
        />
        <Button
          type="button"
          variant={BUTTON_VARIANT.SECONDARY}
          aria-describedby={hintId}
          onClick={() => chooser.current?.click()}
        >
          {t('action')}
        </Button>
      </div>
      {attached.refused === null ? null : (
        <p role="alert" className={styles.error}>
          {t(`refused.${attached.refused.why}`, { name: attached.refused.name })}
        </p>
      )}
      {attached.held.length === 0 ? null : (
        <ul className={styles.attachList} aria-label={t('listLabel')}>
          {attached.held.map((file) => (
            <li key={file.id} className={styles.attachFile}>
              <span className={styles.attachName}>{file.name}</span>
              <span className={styles.attachMeta}>
                {t('size', supportAttachmentSize(file.size))}
                {' · '}
                <button
                  type="button"
                  className={styles.attachRemove}
                  aria-label={t('removeLabel', { name: file.name })}
                  onClick={() => remove(file.id)}
                >
                  {t('remove')}
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
