/**
 * S-34's draft in the browser (task 236; `architecture.md` §12.5.6's task-236 row (4)) — the form's fields as typed, in
 * `localStorage`, so a question survives a closed tab until it is sent. **A slot per reader**: keyed by the account for a
 * member, as the autosave's queue is (`pending-store.ts`), so a second person signing in on one browser never reads the
 * first's draft; one slot for a visitor. **The key carries its version**, so a later shape is a new key rather than a
 * misread of this one.
 *
 * **A convenience, never a record**: a store the browser refuses (site data blocked, quota spent) throws on access, which
 * here reads as *no draft* and a write that keeps nothing — the form still sends. What is read is `unknown`, for
 * `contact-draft.ts` to validate; nothing here knows the form's shape. The cookie policy lists this module
 * (`lib/cookie-inventory.ts`).
 *
 * **Where the draft stands is this store's too**, shaped for `useSyncExternalStore` as `pending-verification-store.ts`
 * is: the server's snapshot is always *reading*, since there is no browser store to read, and the form says *restored*,
 * *saved* or *refused* from the client's — which is why this exists instead of state set in an effect, which
 * `react-hooks/set-state-in-effect` rejects.
 */
const SLOT_PREFIX = 'easyesg.support-draft.v1';
const VISITOR_SLOT = 'visitor';

/** Where a slot's draft stands. `reading` until the slot has been read back, and nothing is kept meanwhile. */
export const DRAFT_STANDING = {
  READING: 'reading',
  KEEPING: 'keeping',
  RESTORED: 'restored',
  SAVED: 'saved',
  REFUSED: 'refused',
} as const;

export type DraftStanding = (typeof DRAFT_STANDING)[keyof typeof DRAFT_STANDING];

const standings = new Map<string, DraftStanding>();
const listeners = new Set<() => void>();

const stand = (input: { readonly slot: string; readonly standing: DraftStanding }): void => {
  if (standings.get(input.slot) === input.standing) return;
  standings.set(input.slot, input.standing);
  for (const listener of listeners) listener();
};

/** The slot a reader's draft is kept under — their account's, or the visitor's. */
export const supportDraftSlot = (accountId: string | null): string =>
  `${SLOT_PREFIX}.${accountId ?? VISITOR_SLOT}`;

/** For `useSyncExternalStore`: this page's changes of standing, the only ones its readers need. */
export function subscribeDraftStanding(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const draftStandingOf = (slot: string): DraftStanding => standings.get(slot) ?? DRAFT_STANDING.READING;

export const serverDraftStanding = (): DraftStanding => DRAFT_STANDING.READING;

/** The stored draft as parsed JSON, or `null` where there is none or nothing will answer. */
export function readSupportDraft(slot: string): unknown {
  try {
    const raw = localStorage.getItem(slot);
    return raw === null ? null : (JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

/** Marks the slot read back — *restored* where a draft was found, otherwise simply kept from now on. */
export function draftReadBack(input: { readonly slot: string; readonly restored: boolean }): void {
  stand({ slot: input.slot, standing: input.restored ? DRAFT_STANDING.RESTORED : DRAFT_STANDING.KEEPING });
}

/**
 * Keeps the draft — `saying` it was saved where the reader pressed *Save as draft*. A refused write says so either way,
 * so *Save as draft* never claims what did not happen and a reader is told before they leave. `false` where refused.
 */
export function writeSupportDraft(input: {
  readonly slot: string;
  readonly draft: unknown;
  readonly saying?: boolean;
}): boolean {
  let kept: boolean;
  try {
    localStorage.setItem(input.slot, JSON.stringify(input.draft));
    kept = true;
  } catch {
    kept = false;
  }
  if (!kept) stand({ slot: input.slot, standing: DRAFT_STANDING.REFUSED });
  else if (input.saying === true) stand({ slot: input.slot, standing: DRAFT_STANDING.SAVED });
  return kept;
}

/** Forgets the draft — once the request is sent, or when the form holds nothing worth keeping. */
export function clearSupportDraft(slot: string): void {
  try {
    localStorage.removeItem(slot);
  } catch {
    // Refused storage held nothing to clear.
  }
}
