import { decimalForEditing, parseDecimalInput, type DecimalFormatter } from '@easyesg/i18n';

/**
 * A number typed into one of A-05's tables, by the application's shared reading of one (`@easyesg/i18n`'s
 * `decimal-input.ts`; task 295): kept as typed while it is edited, and as the canonical decimal a set stores on its way
 * out. A factor of six decimals goes through text the whole way — a float would change its last digit.
 */
export const NUMBER_FAULT = {
  MISSING: 'missing',
  /** Not a number. */
  UNREAD: 'unread',
  /** `1.700` in Romanian: a thousand seven hundred, or one point seven. */
  TWO_WAYS: 'two-ways',
  /** Zero or less, where only an amount above it means anything. */
  NOT_POSITIVE: 'not-positive',
  NEGATIVE: 'negative',
} as const;

export type NumberFault = (typeof NUMBER_FAULT)[keyof typeof NUMBER_FAULT];

/** What may not even be saved in a draft: a text the store would keep and nobody could read back as a number. */
export const isUnreadNumber = (fault: NumberFault): boolean =>
  fault === NUMBER_FAULT.UNREAD || fault === NUMBER_FAULT.TWO_WAYS;

interface Typed {
  readonly text: string;
  readonly format: DecimalFormatter;
}

/** The decimal a text holds, or `null` where it holds none that can be read one way. */
export function decimalTyped({ text, format }: Typed): string | null {
  const reading = parseDecimalInput({ raw: text, format });
  return 'value' in reading ? reading.value : null;
}

/** What is wrong with a number, or `null`. `above` says whether zero will do. */
export function numberFault({ text, format, above }: Typed & { readonly above: boolean }): NumberFault | null {
  const reading = parseDecimalInput({ raw: text, format });
  if ('ambiguous' in reading) return NUMBER_FAULT.TWO_WAYS;
  if ('invalid' in reading) return NUMBER_FAULT.UNREAD;
  if (reading.value === null) return NUMBER_FAULT.MISSING;
  if (reading.value.startsWith('-')) return above ? NUMBER_FAULT.NOT_POSITIVE : NUMBER_FAULT.NEGATIVE;
  return above && /^0(\.0+)?$/u.test(reading.value) ? NUMBER_FAULT.NOT_POSITIVE : null;
}

/** A number's fault with the text it is in, as a set's list of faults holds one: its words may quote the text back. */
export function numberFaultIn(
  input: Typed & { readonly above: boolean },
): { readonly fault: NumberFault; readonly text: string } | null {
  const fault = numberFault(input);
  return fault === null ? null : { fault, text: input.text };
}

/** The fault of a number that may be left out: a text that is none. Any number at all will do, one below zero too. */
export function unreadIn(input: Typed): NumberFault | null {
  const fault = numberFault({ ...input, above: false });
  return fault !== null && isUnreadNumber(fault) ? fault : null;
}

/** The two ways a text reads, in the reader's own figures, for the message that asks which. */
export function twoReadings({ text, format }: Typed): { readonly thousands: string; readonly decimal: string } | null {
  const reading = parseDecimalInput({ raw: text, format });
  if (!('ambiguous' in reading)) return null;
  return {
    thousands: decimalForEditing({ value: reading.ambiguous.thousands, format }),
    decimal: decimalForEditing({ value: reading.ambiguous.decimal, format }),
  };
}

/** A stored decimal as it is typed. What is not one — a draft saved with the field empty — is shown as it is. */
export const typedDecimal = (input: { readonly value: unknown; readonly format: DecimalFormatter }): string =>
  typeof input.value === 'string' ? decimalForEditing({ value: input.value, format: input.format }) : '';

const withoutTrailingZeros = (value: string): string => (value.includes('.') ? value.replace(/\.?0+$/u, '') : value);

/** Whether two texts are one number — `0,20` is `0,2` — or, where either is no number, one text. */
export function sameNumber(input: { readonly a: string; readonly b: string; readonly format: DecimalFormatter }): boolean {
  const a = decimalTyped({ text: input.a, format: input.format });
  const b = decimalTyped({ text: input.b, format: input.format });
  if (a === null || b === null) return input.a.trim() === input.b.trim();
  return withoutTrailingZeros(a) === withoutTrailingZeros(b);
}

/** A stored proportion as the percentage it is read as: `0.5` is `50`. By its digits, never through a float. */
export function percentOf(proportion: unknown): string {
  if (typeof proportion !== 'string' || !/^\d+(\.\d+)?$/u.test(proportion)) return '';
  const [whole = '', fraction = ''] = proportion.split('.');
  const digits = `${whole}${fraction.padEnd(2, '0')}`;
  const cut = digits.length - Math.max(fraction.length - 2, 0);
  const shifted = `${digits.slice(0, cut)}.${digits.slice(cut)}`;
  return withoutTrailingZeros(shifted.replace(/^0+(?=\d)/u, '')).replace(/\.$/u, '');
}

/** And back: `50` is `0.5`. */
export function proportionOf(percent: string): string {
  const [whole = '', fraction = ''] = percent.split('.');
  const digits = `${whole.padStart(3, '0')}${fraction}`;
  const cut = Math.max(whole.length, 3) - 2;
  return withoutTrailingZeros(`${digits.slice(0, cut)}.${digits.slice(cut)}`);
}
