import { DISCLOSURE_STATE, type DisclosureField, type DisclosureValueWrite } from '@easyesg/contracts';
import { formatCoordinates, parseCoordinates, COORDINATES } from '@/lib/coordinates';
import { priorDraftOf, type PriorValue } from './comparatives';
import { SITE_ELEMENT } from './site-fields';
import { draftOf, storedDraftOf, writeFor } from './values';

/**
 * What a site's one foot says for its five fields (task 292; `design_spec.md` S-07 as amended 22 Dec 2026) — said once
 * where it is true of all of them, and left to each field where it is not.
 */
export const PROVENANCE = { RECORD: 'record', CARRIED: 'carried' } as const;

export type Provenance = (typeof PROVENANCE)[keyof typeof PROVENANCE];

/** Where every answer of the site came from, or `null` where they came from more than one place or there is none. */
export function sharedProvenance(fields: readonly DisclosureField[]): Provenance | null {
  const answered = fields.filter((field) => draftOf(field) !== '');
  if (answered.length === 0) return null;
  // Carried first, as a field's own marker reads them: it says more about the answer than the record does.
  if (answered.every((field) => field.carriedForward)) return PROVENANCE.CARRIED;
  if (answered.every((field) => field.fromRecord && !field.carriedForward)) return PROVENANCE.RECORD;
  return null;
}

export const LAST_YEAR = {
  /** Last year's report held no such site. */
  NONE: 'none',
  SAME: 'same',
  DIFFERS: 'differs',
} as const;

export type LastYear =
  | { readonly kind: typeof LAST_YEAR.NONE }
  | { readonly kind: typeof LAST_YEAR.SAME }
  | {
      readonly kind: typeof LAST_YEAR.DIFFERS;
      /** Last year's answers in the card's order, each in its control's form. */
      readonly answers: readonly { readonly field: DisclosureField; readonly draft: string }[];
      /** What using them would write, empty where nothing is offered. */
      readonly carry: readonly DisclosureValueWrite[];
    };

/**
 * Last year's site beside this year's (FR-46, FR-47).
 *
 * **Carrying fills what is empty, and only for the same place.** One address is five answers, so last year's town under
 * a street typed this year would be an address nobody is at: where an answer already given is another, last year's is
 * shown and not offered.
 */
export function lastYearOf(input: {
  readonly fields: readonly DisclosureField[];
  readonly priorOf: (field: DisclosureField) => PriorValue | null;
}): LastYear {
  const answers = input.fields.flatMap((field) => {
    const prior = input.priorOf(field);
    const draft = prior === null ? '' : priorDraftOf({ field, prior });
    return draft === '' ? [] : [{ field, draft }];
  });
  if (answers.length === 0) return { kind: LAST_YEAR.NONE };
  if (answers.every(stands)) return { kind: LAST_YEAR.SAME };
  const moved = answers.some((answer) => draftOf(answer.field) !== '' && !stands(answer));
  const carry = moved
    ? []
    : answers
        .filter(({ field }) => storedDraftOf(field) === '' && field.state !== DISCLOSURE_STATE.NOT_AVAILABLE)
        .map(({ field, draft }) => ({ ...writeFor(field, draft), carriedForward: true }));
  return { kind: LAST_YEAR.DIFFERS, answers, carry };
}

const stands = ({ field, draft }: { readonly field: DisclosureField; readonly draft: string }): boolean =>
  comparable(field, draftOf(field)) === comparable(field, draft);

/** One place has several spellings: the record pads a point to six decimals and a person does not. */
function comparable(field: DisclosureField, draft: string): string {
  if (field.elementKey !== SITE_ELEMENT.COORDINATES) return draft;
  const parsed = parseCoordinates(draft);
  return parsed.kind === COORDINATES.EMPTY || parsed.kind === COORDINATES.INVALID ? draft : formatCoordinates(parsed);
}
