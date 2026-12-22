'use client';

import { useState } from 'react';

/**
 * A value typed into one of a line's fields, committed when the reader leaves it, as every value in the wizard is
 * (UX-34, FR-37): no save button, nothing sent on each keystroke. **Shared by the line's name and its reason**, which
 * differ in their control and in what leaving the field does (`vercel-composition-patterns`: two components over one hook
 * rather than one component switching on a flag).
 *
 * **`onCommit` answers the refusal, or `null`**: the caller knows what its value must be — a figure that reads as a
 * number, a reason with words in it — and says so in NFR-79's three parts; this holds the draft and what was said.
 * **One value, the draft and its refusal together**, because a blur writes both and a keystroke clears the one and
 * moves the other (the root `CLAUDE.md`'s reducer rule, met by a single `useState` over one object).
 *
 * **Remounted, not resynchronised**, when the stored value changes: a field that stays on screen is keyed by that value,
 * and one that opens to be typed in is mounted as it opens, so an acknowledgement that rewrote it shows the stored text
 * rather than a stale draft.
 */
export function useCommitDraft(input: {
  readonly value: string;
  readonly onCommit: (draft: string) => string | null;
}) {
  const [entry, setEntry] = useState<{ readonly draft: string; readonly error: string | null }>({
    draft: input.value,
    error: null,
  });
  return {
    draft: entry.draft,
    error: entry.error ?? undefined,
    edit: (draft: string) => setEntry({ draft, error: null }),
    /** Hands the draft on where it changed, and answers whether it was taken — what a field that closes on it asks. */
    commit: (): boolean => {
      const error = entry.draft === input.value ? null : input.onCommit(entry.draft);
      setEntry({ draft: entry.draft, error });
      return error === null;
    },
  };
}
