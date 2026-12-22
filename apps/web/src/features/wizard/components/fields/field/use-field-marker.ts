'use client';

import { DISCLOSURE_STATE, type DisclosureField, type DisclosureState } from '@easyesg/contracts';
import { FIELD_TONE, SAVE_STATE, type FieldTone, type SaveState } from '@easyesg/ui';
import type { Verdict } from '@easyesg/validation';
import { useTranslations } from 'next-intl';
import { markerFor } from '../../../tools/field-marker';
import { isRowTotal } from '../../../tools/worked-out';
import { FIELD_MESSAGES } from '../shared/step-messages';

/**
 * The tag beside a question's name (§4.10, §6.4): **how its answer is on its way, while it is, and otherwise what the
 * answer says about itself** — the rule is `tools/field-marker.ts`'s, and the words are the catalogue's. Its own hook
 * since task 292, when a site's fields came to be drawn by their card rather than as rows of the step.
 *
 * Every word is read by its literal key, so one the catalogue lacks fails `pnpm typecheck` rather than drawing an empty
 * tag. `ok` is the absence of a tag, so there is no word to read for it.
 */
export function useFieldMarker(input: {
  readonly field: DisclosureField;
  readonly verdict: Verdict | null;
  readonly sync: SaveState;
  /** Whether a question holding nothing says so — not on a read-only step, nor in a site's card, which asks as one. */
  readonly saysUnanswered: boolean;
}): { readonly label: string; readonly tone: FieldTone } | undefined {
  const { field, verdict, sync, saysUnanswered } = input;
  const t = useTranslations(FIELD_MESSAGES);
  const tMarker = useTranslations(`${FIELD_MESSAGES}.markers`);
  if (sync !== SAVE_STATE.SAVED) return { label: t(`sync.${sync}`), tone: SYNC_TONE[sync] };

  const labels: Readonly<Record<DisclosureState, string>> = {
    [DISCLOSURE_STATE.OK]: '',
    [DISCLOSURE_STATE.MISSING]: tMarker('missing'),
    [DISCLOSURE_STATE.INCONSISTENCY]: tMarker('inconsistency'),
    [DISCLOSURE_STATE.ERROR]: tMarker('error'),
    [DISCLOSURE_STATE.INVALID_URL]: tMarker('invalid_url'),
    [DISCLOSURE_STATE.NOT_AVAILABLE]: tMarker('not_available'),
    [DISCLOSURE_STATE.NOT_MATERIAL]: tMarker('not_material'),
    [DISCLOSURE_STATE.NIL_RETURN]: tMarker('nil_return'),
  };
  return markerFor({
    field,
    verdict,
    labels,
    provenance: {
      carried: t('carried'),
      // A total beside the parts it adds says it is worked out in its own box; a tag would single it out among them.
      calculated: isRowTotal(field) ? null : t('calculated'),
      overridden: t('overridden'),
      record: t('fromRecord'),
    },
    unanswered: saysUnanswered ? t('unanswered') : null,
  });
}

/** How a pending field paints: the cascade's pending role while it waits, error once it failed. */
const SYNC_TONE: Readonly<Record<Exclude<SaveState, typeof SAVE_STATE.SAVED>, FieldTone>> = {
  [SAVE_STATE.QUEUED]: FIELD_TONE.PENDING,
  [SAVE_STATE.SAVING]: FIELD_TONE.PENDING,
  [SAVE_STATE.FAILED]: FIELD_TONE.ERROR,
};
