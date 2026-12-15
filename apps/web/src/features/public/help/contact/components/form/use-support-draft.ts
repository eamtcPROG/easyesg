import type { Locale } from '@easyesg/i18n';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import type { UseFormGetValues, UseFormReset, UseFormSubscribe } from 'react-hook-form';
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
 * **Written from the form's own subscription, which draws nothing** (task 276.3; §12.5.6's task-276 row (6)): the form is
 * the caller, so watching the fields from here drew every part of it again for each letter of the question. At every
 * change still, with no wait between — a tab closed mid-sentence keeps the sentence.
 *
 * **The read-back is declared before the subscription**, so in the commit that mounts the form the draft is in it before
 * the first change is listened for.
 */
export function useSupportDraft({
  subscribe,
  getValues,
  reset,
  slot,
  reports,
  startedIn,
}: {
  readonly subscribe: UseFormSubscribe<ContactFields>;
  readonly getValues: UseFormGetValues<ContactFields>;
  readonly reset: UseFormReset<ContactFields>;
  /** The reader's slot — their account's, or the visitor's. */
  readonly slot: string;
  readonly reports: readonly ContactReport[];
  /** The reply language the form starts from — a reply language left there is not something typed. */
  readonly startedIn: Locale;
}) {
  const standing = useSyncExternalStore(subscribeDraftStanding, () => draftStandingOf(slot), serverDraftStanding);

  useEffect(() => {
    const draft = storedDraftOf(readSupportDraft(slot));
    if (draft !== null) reset(restoredDraftOf({ draft, reports }));
    draftReadBack({ slot, restored: draft !== null });
  }, [slot, reports, reset]);

  useEffect(
    () =>
      subscribe({
        formState: { values: true },
        callback: ({ values }) => {
          if (holdsDraft({ fields: values, startedIn })) writeSupportDraft({ slot, draft: values });
          else clearSupportDraft(slot);
        },
      }),
    [subscribe, slot, startedIn],
  );

  const save = useCallback(() => {
    writeSupportDraft({ slot, draft: getValues(), saying: true });
  }, [slot, getValues]);

  const forget = useCallback(() => clearSupportDraft(slot), [slot]);

  return { standing, save, forget };
}
