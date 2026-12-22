'use client';

import { DISCLOSURE_STATE, type DisclosureField as DisclosureFieldShape } from '@easyesg/contracts';
import { Button, BUTTON_VARIANT, DisclosureField, FIELD_TONE } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { memo } from 'react';
import { fieldAnchor } from '@/lib/field-href';
import { syncStateOf, writeKey } from '../../../tools/autosave-state';
import { TONE_OF_STATE } from '../../../tools/field-tone';
import { resumeWrite } from '../../../tools/values';
import { useAutosaveActions, useAutosaveSelector } from '../../providers/autosave-context';
import { useFieldFindings } from '../../providers/validation-context';
import { DisclosureControl } from '../controls/disclosure-control';
import { FindingMessages } from '../field/finding-messages';
import { useFieldMarker } from '../field/use-field-marker';
import { FIELD_MESSAGES } from '../shared/step-messages';
import siteStyles from '../styles/site.module.css';
import styles from '../styles/step.module.css';

/**
 * One of a site's five questions, inside its card (task 292; `design_spec.md` S-07 as amended 22 Dec 2026): the same
 * anatomy and the same control a question standing alone has, less what the card says once for all five — last year's
 * answer, the change history, the declaration, the way to the company's record, and where the answers came from while
 * that is one place.
 *
 * **It is never tagged *not answered***: the card asks one question in five parts, and five tags on an empty site would
 * say five times what its empty boxes say. What a check found stays here, at the field it is about, under the ids a
 * finding's address lands on.
 */
export const SiteField = memo(function SiteField({
  field,
  help,
  note,
  saysProvenance,
}: {
  /** The question as it stands now, whoever last answered it — the reader, a chosen address or the pin. */
  readonly field: DisclosureFieldShape;
  /** What to know before answering, or `null` where the search above has said it. */
  readonly help: string | null;
  /** What to know about the box itself, beneath it: that the pin writes it. */
  readonly note: string | null;
  /** Whether the answer says where it came from here, the five having come from more than one place. */
  readonly saysProvenance: boolean;
}) {
  const t = useTranslations(FIELD_MESSAGES);
  const { change } = useAutosaveActions();
  const key = writeKey(field);
  const sync = useAutosaveSelector((state) => syncStateOf(state, key));
  const findings = useFieldFindings(key);
  const verdict = findings[0]?.verdict ?? null;
  const declared = field.state === DISCLOSURE_STATE.NOT_AVAILABLE;
  const marker = useFieldMarker({
    field: saysProvenance ? field : { ...field, fromRecord: false, carriedForward: false },
    verdict,
    sync,
    saysUnanswered: false,
  });

  const labelId = fieldAnchor(key);
  const helpId = `${labelId}-help`;
  const noteId = `${labelId}-note`;
  const messageId = `${labelId}-message`;
  const message =
    verdict !== null ? (
      <FindingMessages findings={findings} />
    ) : declared ? (
      <>
        <span className={styles.recorded}>{t('notAvailable.recorded')}</span>
        {field.notAvailableReason}
      </>
    ) : undefined;
  const describedBy = [help === null ? null : helpId, note === null ? null : noteId, message ? messageId : null]
    .filter((id) => id !== null)
    .join(' ');

  return (
    <DisclosureField
      labelId={labelId}
      helpId={helpId}
      messageId={messageId}
      label={field.label ?? t('unnamed')}
      help={help}
      marker={marker?.label}
      markerTone={marker?.tone}
      message={message}
      messageTone={verdict !== null ? TONE_OF_STATE[verdict] : declared ? FIELD_TONE.REASONED : FIELD_TONE.NEUTRAL}
      act={
        declared ? (
          <Button variant={BUTTON_VARIANT.SUBTLE} onClick={() => change(resumeWrite(field))}>
            {t('notAvailable.resume')}
          </Button>
        ) : undefined
      }
      // The card's one declaration asks which of the five (`site-declaration.tsx`).
      notAvailable={null}
    >
      <DisclosureControl field={field} labelledBy={labelId} describedBy={describedBy} onCommit={change} />
      {note === null ? null : (
        <p id={noteId} className={siteStyles.note}>
          {note}
        </p>
      )}
    </DisclosureField>
  );
});
