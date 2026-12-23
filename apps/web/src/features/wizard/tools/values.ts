import {
  COLUMN_OF_KIND,
  DISCLOSURE_STATE,
  VALUE_COLUMN,
  type DisclosureField,
  type DisclosureValueResponse,
  type DisclosureValueWrite,
} from '@easyesg/contracts';

/**
 * From a control's draft to the write the store takes, and back (task 35.2).
 *
 * Which of the four typed columns a kind answers into is the taxonomy's business (§7.3), and the
 * browser reads that decision from `@easyesg/contracts`' `COLUMN_OF_KIND` rather than restating it.
 */
export { COLUMN_OF_KIND, VALUE_COLUMN } from '@easyesg/contracts';

/**
 * A boolean disclosure as a choice — the two option values the control offers. Radix reserves `''`
 * for "no choice", which is what an unanswered boolean is, so neither member may be empty.
 */
export const BOOLEAN_CHOICE = { YES: 'yes', NO: 'no' } as const;

export type BooleanChoice = (typeof BOOLEAN_CHOICE)[keyof typeof BOOLEAN_CHOICE];

/** The value a field **holds in the store**, in the column its kind answers into, as a draft. */
export function storedDraftOf(field: DisclosureField): string {
  return columnDraft(field.kind, field);
}

/**
 * What a control **shows**: the stored value, or the platform's default where nothing is stored
 * (task 36.2; FR-27, UX-109).
 *
 * The two are deliberately different functions rather than one with a flag. A control starts its
 * draft here and its *committed* at `storedDraftOf`, which is precisely what makes an untouched
 * default commit on blur: the draft differs from what was last sent (§12.5.6, task 91.2's row —
 * *"a default nobody edits becomes an answer when the client commits it"*). One function could not
 * express that difference, and a control seeding both from the same place would silently discard
 * every pre-filled value the reporter accepted.
 */
export function draftOf(field: DisclosureField): string {
  const stored = storedDraftOf(field);
  if (stored !== '' || field.defaultValue === null) return stored;
  return columnDraft(field.kind, field.defaultValue);
}

/** The one column-to-draft mapping both readings share. */
function columnDraft(
  kind: DisclosureField['kind'],
  value: Pick<DisclosureField, 'valueNumeric' | 'valueText' | 'valueBoolean' | 'valueDate'>,
): string {
  switch (COLUMN_OF_KIND[kind]) {
    case VALUE_COLUMN.NUMERIC:
      return value.valueNumeric ?? '';
    case VALUE_COLUMN.DATE:
      return value.valueDate ?? '';
    case VALUE_COLUMN.BOOLEAN:
      if (value.valueBoolean === null) return '';
      return value.valueBoolean ? BOOLEAN_CHOICE.YES : BOOLEAN_CHOICE.NO;
    default:
      return value.valueText ?? '';
  }
}

/**
 * The writes that turn a step's shown defaults into stored answers (task 36.2; FR-27, UX-34).
 *
 * **UX-34 says *"on blur or step change"*, and for a default that has to mean the step the reporter
 * arrives at, not the one they leave.** `useAutosave` states the reason in its own header — *"a step
 * change persists; it does not fire"* — and mirrors the queue to the durable store **in an effect**,
 * so a write enqueued from an unmount cleanup updates a reducer nobody will read and never reaches
 * the store. Arrival is the moment the machinery can carry, and it is a step change like any other.
 *
 * A field whose draft already equals what is stored contributes nothing, so this is empty on every
 * visit after the first — and empty for every field the platform cannot answer, which is most.
 */
export function outstandingDefaults(fields: readonly DisclosureField[]): readonly DisclosureValueWrite[] {
  return fields.flatMap((field) => {
    const shown = draftOf(field);
    return shown === '' || shown === storedDraftOf(field) ? [] : [writeFor(field, shown)];
  });
}

/**
 * How an `enumeration_set` answer is written — **re-exported, not declared** (task 36.13).
 *
 * It was declared here while the browser was the only thing that split one. The api reads it too
 * since B1's omitted-disclosures list decides which modules read as omitted (UX-29), so it moved to
 * `@easyesg/contracts` — the place both tiers already share — rather than becoming two spellings of
 * one fact. Re-exported so every call site in this feature is unchanged.
 */
import { MEMBER_SEPARATOR } from '@easyesg/contracts';

export { MEMBER_SEPARATOR, membersOf } from '@easyesg/contracts';

/** Those members back as one draft. Empty is the empty string, which clears the field. */
export const draftOfMembers = (members: readonly string[]): string => members.join(MEMBER_SEPARATOR);

/**
 * Which unit this field is answered in — the reporter's choice, else what the row was written with,
 * else the one unit the standard admits (task 91.4; UX-14).
 *
 * **Where several are admitted there is NO default, and that is a decision rather than an omission**
 * (project owner, 8 Sep 2026, closing a question this function's first version answered by
 * accident). It read `?? field.unitCodes[0]`, on the belief that EFRAG's list order is a
 * preference — nothing in the package says so, and the Digital Template contradicts it outright: its
 * B4 cell ships **`metric tonnes (t)`** while the taxonomy lists `[utr:kg,utr:t]`. Combined with
 * task 91.2's rule that a shown default becomes an answer on commit, a reporter who typed a figure
 * and never opened the chooser would have filed **kilogrammes where the standard's own workbook
 * files tonnes** — a thousandfold error on a pollution disclosure, written silently.
 *
 * So `null` until chosen, and UX-14 is the better served for it: an *explicit* unit is what that
 * rule asks for, and a chosen one is more explicit than an assumed one. A figure entered before the
 * choice is stored with no unit — visible as a gap, which validation (task 40) is what expresses —
 * rather than stored under a unit nobody picked.
 *
 * **One admitted unit is not a choice and is applied**: UX-14's *fixed by the taxonomy* branch, 27
 * of the 40 elements that carry a unit list at all.
 *
 * `null` too where the standard states none — 38 of the 78 quantitative elements, a headcount or a
 * ratio among them, which render no unit rather than an invented one.
 */
export const unitOf = (
  field: Pick<DisclosureField, 'unitCode' | 'unitCodes'>,
  chosen: string | null,
): string | null =>
  chosen ?? field.unitCode ?? (field.unitCodes.length === 1 ? (field.unitCodes[0] ?? null) : null);

/**
 * The write for one field's new value, or its clearing.
 *
 * `null` clears: the row keeps its natural key and holds nothing, in state `ok` — a row's state is an
 * answer's kind and never a verdict, so `missing` is a finding the api raises, not a state this writes
 * (182/17; the api refuses it since task 41.2). Kept rather than deleted, so a default does not return. The carried-forward mark is dropped on any edit (UX-32: marked
 * as carried *until edited*), and a not-available reason cannot outlive its state (§7.3's check).
 */
export function writeFor(
  field: Pick<DisclosureField, 'elementKey' | 'dimensionKey' | 'ordinal' | 'kind' | 'unitCode'>,
  value: string | boolean | null,
): DisclosureValueWrite {
  const column = COLUMN_OF_KIND[field.kind];
  // The generated write type carries no `null`: an absent column is omitted, and the api's own
  // controller reads an omission as null. Only the answered column is set.
  const base: DisclosureValueWrite = {
    elementKey: field.elementKey,
    dimensionKey: field.dimensionKey,
    ordinal: field.ordinal,
    ...(field.unitCode === null ? {} : { unitCode: field.unitCode }),
    state: DISCLOSURE_STATE.OK,
    carriedForward: false,
  };
  if (value === null) return base;
  switch (column) {
    case VALUE_COLUMN.NUMERIC:
      return { ...base, valueNumeric: String(value) };
    case VALUE_COLUMN.DATE:
      return { ...base, valueDate: String(value) };
    case VALUE_COLUMN.BOOLEAN:
      return { ...base, valueBoolean: typeof value === 'boolean' ? value : value === BOOLEAN_CHOICE.YES };
    default:
      return { ...base, valueText: String(value) };
  }
}

/**
 * FR-32's reasoned non-answer, and the return from it (UC-31, UX-15; task 36.5).
 *
 * **A pair of functions rather than a third argument to `writeFor`**, because they are not the same
 * act. `writeFor` carries a *value* into the column its kind answers into; these carry a **state**,
 * and the value columns go with it — a figure left behind under `not_available` would be exported
 * as a gap while the store still held a number (UX-119: a reader must never be unable to tell a
 * zero from a gap).
 *
 * **The reason is required exactly when the state is `not_available`**, which is the store's own
 * `CHECK` rather than this module's opinion — so resuming clears it in the same write, and a reason
 * cannot outlive the state it explains.
 */
export function notAvailableWrite(
  field: Pick<DisclosureField, 'elementKey' | 'dimensionKey' | 'ordinal'>,
  reason: string,
): DisclosureValueWrite {
  return {
    elementKey: field.elementKey,
    dimensionKey: field.dimensionKey,
    ordinal: field.ordinal,
    state: DISCLOSURE_STATE.NOT_AVAILABLE,
    notAvailableReason: reason,
    // A declared gap is the reporter's own decision, so it is no longer last year's answer.
    carriedForward: false,
  };
}

/**
 * Back to unanswered, from a declared gap.
 *
 * **An empty row rather than the value that was there before**, because there is none: declaring
 * cleared the columns, and inventing a previous value from the screen's memory would resurrect a
 * figure the reporter deliberately withdrew. Resuming means the field is open again, not that the
 * old answer returns. In state `ok`, as `writeFor`'s clearing is: a row holds answers only (182/17).
 */
export function resumeWrite(
  field: Pick<DisclosureField, 'elementKey' | 'dimensionKey' | 'ordinal'>,
): DisclosureValueWrite {
  return {
    elementKey: field.elementKey,
    dimensionKey: field.dimensionKey,
    ordinal: field.ordinal,
    state: DISCLOSURE_STATE.OK,
    // **Omitted, not null.** The generated write type carries no `null` here — an absent member is
    // how this wire says *clear it*, which `writeFor` above records for the value columns; the
    // store's own `CHECK` then refuses a reason that outlived its state.
    carriedForward: false,
  };
}

/**
 * **A carried value, confirmed: the same answer, now this year's** (task 191; FR-47 item 4, UX-32 as amended
 * 5 Oct 2026, 182/29). A reporter who has read a value carried forward and found it still right says so without
 * retyping it: the stored value is written again, its unit with it, and the mark goes, because `writeFor` writes every
 * value with the flag off — UX-32's *until edited* — and this is that write with nothing edited. So the trail records
 * the mark's clearing like any change (FR-54), and the value is left exactly as stored.
 *
 * A carried field always holds a value — carrying is offered on an empty field and writes one — so an empty draft
 * clears rather than writing an empty string, as the controls do.
 */
export function confirmedWrite(field: DisclosureField): DisclosureValueWrite {
  const draft = storedDraftOf(field);
  return writeFor(field, draft === '' ? null : draft);
}

/** A field as the screen shows it once the API has acknowledged a write for it. */
export function withCommitted(
  field: DisclosureField,
  value: DisclosureValueResponse | undefined,
): DisclosureField {
  return value === undefined
    ? field
    : answeredAs({
        served: field,
        answered: {
          ...field,
          valueNumeric: value.valueNumeric,
          valueText: value.valueText,
          valueBoolean: value.valueBoolean,
          valueDate: value.valueDate,
          unitCode: value.unitCode,
          state: value.state,
          notAvailableReason: value.notAvailableReason,
          carriedForward: value.carriedForward,
        },
      });
}

/**
 * A field as it stands with a write still in the queue (task 292) — a site's card draws its pin and its title from the
 * answer the reader has just given, and a chosen address must be seen in the fields at once, offline too. **What the
 * write leaves out is empty**, which is how the store reads an absent column.
 */
export function withPending(field: DisclosureField, write: DisclosureValueWrite | undefined): DisclosureField {
  return write === undefined
    ? field
    : answeredAs({
        served: field,
        answered: {
          ...field,
          valueNumeric: write.valueNumeric ?? null,
          valueText: write.valueText ?? null,
          valueBoolean: write.valueBoolean ?? null,
          valueDate: write.valueDate ?? null,
          unitCode: write.unitCode ?? null,
          state: write.state,
          notAvailableReason: write.notAvailableReason ?? null,
          carriedForward: write.carriedForward ?? false,
        },
      });
}

/**
 * A field given an answer since it was read (task 292), as the next read of the step would serve it: **it is still the
 * company record's only while it says what the record gave**, and an answer emptied stays empty, because a row in any
 * state is a decision and the record's default is offered to none (`read-wizard-step.use-case.ts`).
 */
function answeredAs({
  served,
  answered,
}: {
  readonly served: DisclosureField;
  readonly answered: DisclosureField;
}): DisclosureField {
  const now = { ...answered, defaultValue: null };
  return { ...now, fromRecord: served.fromRecord && draftOf(now) === draftOf(served) };
}
