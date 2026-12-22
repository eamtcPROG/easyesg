import type { WriteCalcLineRequest } from '@easyesg/contracts';
import { fieldsOf, withMonth, writeOf, type LineFields } from './line-write';
import type { LineView } from './lines';
import { monthTotal } from './month-total';

/**
 * What each edit on a line's card comes to (tasks 39.1, 291; FR-33) — the line written whole, a refusal to say at the
 * field, or nothing to write. Pure, so the rule that matters most here is a spec's and not a browser journey's: **which
 * edits give up the twelve monthly figures**.
 *
 * **Only a different figure does** (project owner, 22 Dec 2026; `design_spec.md` S-09). Choosing *One figure* shows the
 * months' total and writes nothing, so a figure left as it was found, or a unit changed beneath it, keeps all twelve.
 */
export const LINE_EDIT = {
  /** What the field already holds: nothing to send. */
  UNCHANGED: 'unchanged',
  WRITE: 'write',
  REFUSED: 'refused',
} as const;

/** Why an edit is not sent — each the caller's to word. */
export const LINE_REFUSAL = {
  /** Neither a figure nor a reason would be left. */
  REQUIRED: 'required',
  /** A figure with no unit chosen for it. */
  UNIT: 'unit',
  /** The last month emptied. */
  NO_MONTH: 'no_month',
  /** *There is no figure* with no words for why. */
  REASON: 'reason',
} as const;

export type LineRefusal = (typeof LINE_REFUSAL)[keyof typeof LINE_REFUSAL];

export type LineEdit =
  | { readonly kind: typeof LINE_EDIT.UNCHANGED }
  | { readonly kind: typeof LINE_EDIT.WRITE; readonly request: WriteCalcLineRequest }
  | { readonly kind: typeof LINE_EDIT.REFUSED; readonly why: LineRefusal };

const UNCHANGED: LineEdit = { kind: LINE_EDIT.UNCHANGED };
const refused = (why: LineRefusal): LineEdit => ({ kind: LINE_EDIT.REFUSED, why });

/** The line written whole, or refused for what the api would find missing. */
const written = ({ fields, otherwise }: { readonly fields: LineFields; readonly otherwise: LineRefusal }): LineEdit => {
  const request = writeOf(fields);
  return request === null ? refused(otherwise) : { kind: LINE_EDIT.WRITE, request };
};

/** A decimal without the zeros that change nothing, so *353,50* typed over 353.5 is the same figure. */
const plain = (value: string): string =>
  (value.includes('.') ? value.replace(/\.?0+$/u, '') : value).replace(/^0+(?=\d)/u, '');

/** The line's one figure as its card shows it: the figure, or the total of the months it holds. */
export const shownQuantity = (line: Pick<LineView, 'notAvailableReason' | 'quantity' | 'monthlyQuantities'>): string | null =>
  line.notAvailableReason === null ? (line.quantity ?? monthTotal(line.monthlyQuantities ?? [])) : null;

export function figureEdit(input: {
  readonly line: LineView;
  readonly value: string | null;
  readonly unit: string | null;
}): LineEdit {
  const { line, value, unit } = input;
  const shown = shownQuantity(line);
  if (value === null) return shown === null ? UNCHANGED : refused(LINE_REFUSAL.REQUIRED);
  if (shown !== null && plain(value) === plain(shown)) return UNCHANGED;
  if (unit === null) return refused(LINE_REFUSAL.UNIT);
  return written({
    fields: { ...fieldsOf(line), quantity: value, unitCode: unit, notAvailableReason: null, monthlyQuantities: null },
    otherwise: LINE_REFUSAL.REQUIRED,
  });
}

export function monthEdit(input: {
  readonly line: LineView;
  readonly index: number;
  readonly value: string | null;
  readonly unit: string | null;
  /** How many months the period spans. */
  readonly length: number;
}): LineEdit {
  const { line, index, value, unit, length } = input;
  if ((value ?? '') === (line.monthlyQuantities?.[index] ?? '')) return UNCHANGED;
  if (unit === null) return refused(LINE_REFUSAL.UNIT);
  return written({
    fields: {
      ...fieldsOf(line),
      unitCode: unit,
      notAvailableReason: null,
      monthlyQuantities: withMonth({ months: line.monthlyQuantities, index, value, length }),
    },
    otherwise: LINE_REFUSAL.NO_MONTH,
  });
}

/** The unit changed under the figure or the months the line holds — `UNCHANGED` where it holds neither to write it with. */
export function unitEdit(input: { readonly line: LineView; readonly unit: string }): LineEdit {
  const { line, unit } = input;
  if (shownQuantity(line) === null) return UNCHANGED;
  return written({ fields: { ...fieldsOf(line), unitCode: unit }, otherwise: LINE_REFUSAL.REQUIRED });
}

export function reasonEdit(input: { readonly line: LineView; readonly reason: string }): LineEdit {
  const reason = input.reason.trim();
  if (reason === '') return refused(LINE_REFUSAL.REASON);
  return written({
    fields: {
      ...fieldsOf(input.line),
      notAvailableReason: reason,
      quantity: null,
      unitCode: null,
      monthlyQuantities: null,
      overrideTonnes: null,
      overrideExplanation: null,
    },
    otherwise: LINE_REFUSAL.REASON,
  });
}

/** The reporter's own name for the line, `''` giving it back its source's. */
export function nameEdit(input: { readonly line: LineView; readonly name: string }): LineEdit {
  const name = input.name.trim();
  if (name === (input.line.description ?? '')) return UNCHANGED;
  return written({ fields: { ...fieldsOf(input.line), description: name === '' ? null : name }, otherwise: LINE_REFUSAL.REQUIRED });
}

export function overrideEdit(input: {
  readonly line: LineView;
  readonly override: { readonly tonnesCo2e: string; readonly explanation: string } | null;
}): LineEdit {
  return written({
    fields: {
      ...fieldsOf(input.line),
      overrideTonnes: input.override?.tonnesCo2e ?? null,
      overrideExplanation: input.override?.explanation ?? null,
    },
    otherwise: LINE_REFUSAL.REQUIRED,
  });
}
