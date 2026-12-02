import type { Locale } from '@easyesg/i18n';
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { useWatch, type Control, type UseFormGetValues, type UseFormReset } from 'react-hook-form';
import {
  clearSupportDraft,
  draftReadBack,
  draftStandingOf,
  readSupportDraft,
  serverDraftStanding,
  subscribeDraftStanding,
  writeSupportDraft,
} from '@/client/support-draft/support-draft-store';
import { holdsDraft, restoredDraftOf, storedDraftOf } from '../../tools/contact-draft';
import type { ContactReport } from '../../tools/contact-reports';
import type { ContactFields } from '../../tools/contact-request';

/**
 * S-34's draft (task 236; `architecture.md` §12.5.6's task-236 row (4)): read back once when the form mounts — fitted to
 * the reports offered now — then **written as the fields change**, and by *Save as draft*, which says whether the
 * browser kept it; an untouched form keeps nothing. `forget` clears it once the request is sent. Where it stands is the
 * store's (`support-draft-store.ts`), read through `useSyncExternalStore`.
 *
 * **The read-back is declared before the write**, so in the commit that mounts the form the draft is put into the form
 * first and the write that follows keeps what was restored rather than the form's starting values.
 */
export function useSupportDraft({
  control,
  getValues,
  reset,
  slot,
  reports,
  startedIn,
}: {
  readonly control: Control<ContactFields>;
  readonly getValues: UseFormGetValues<ContactFields>;
  readonly reset: UseFormReset<ContactFields>;
  /** The reader's slot — their account's, or the visitor's. */
  readonly slot: string;
  readonly reports: readonly ContactReport[];
  /** The reply language the form starts from — a reply language left there is not something typed. */
  readonly startedIn: Locale;
}) {
  const standing = useSyncExternalStore(subscribeDraftStanding, () => draftStandingOf(slot), serverDraftStanding);
  const fields = useWatch({ control });
  const readBack = useRef(false);

  useEffect(() => {
    const draft = storedDraftOf(readSupportDraft(slot));
    if (draft !== null) reset(restoredDraftOf({ draft, reports }));
    readBack.current = true;
    draftReadBack({ slot, restored: draft !== null });
  }, [slot, reports, reset]);

  useEffect(() => {
    if (!readBack.current) return;
    const current = getValues();
    if (holdsDraft({ fields: current, startedIn })) writeSupportDraft({ slot, draft: current });
    else clearSupportDraft(slot);
  }, [fields, getValues, slot, startedIn]);

  const save = useCallback(() => {
    writeSupportDraft({ slot, draft: getValues(), saying: true });
  }, [slot, getValues]);

  const forget = useCallback(() => clearSupportDraft(slot), [slot]);

  return { standing, save, forget };
}
