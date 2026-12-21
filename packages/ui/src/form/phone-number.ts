import { CALLING_CODES_DROPPING_ZERO, CALLING_CODE_COUNTRIES } from './calling-codes';
import type { PhoneCountry } from './phone-countries';

/**
 * A phone number as the Phone field's two controls hold it, and as the one value its form stores (task 286).
 *
 * Pure, and beside the field rather than in it: the field's hard cases — a number pasted whole, a zero that must go, a
 * stored number no country is named by — are each a line of a spec here and a contrived gesture on screen.
 *
 * **None of this judges a number.** Whether it is one is the api's to say (`phone-number.ts` in the account's domain);
 * this only decides where the country's code ends.
 */
export interface PhoneParts {
  /** The chosen country's two letters. */
  readonly country: string;
  /** What stands in the number's box, as the reader wrote it. */
  readonly number: string;
}

const INTERNATIONAL = '+';

/** `00` is how a phone without a `+` key dials abroad; both say the country's code follows. */
const withPlus = (typed: string): string => typed.trim().replace(/^00/u, INTERNATIONAL);

/** The country a shared code is read back as — the table's first. */
const mainCountryOf = (callingCode: string): string => CALLING_CODE_COUNTRIES[callingCode]?.split(' ')[0] ?? '';

/**
 * What was typed or stored, split at its country's code — or `null` while it names no country yet. No calling code
 * begins another, so the first match is the only one, and the country is known as its last digit is typed.
 */
const splitAtCode = (typed: string, countries: readonly PhoneCountry[]): PhoneParts | null => {
  const written = withPlus(typed);
  if (!written.startsWith(INTERNATIONAL)) return null;
  const digits = written.slice(INTERNATIONAL.length).trimStart();
  const callingCode = countries.find((country) => digits.startsWith(country.callingCode))?.callingCode;
  if (callingCode === undefined) return null;
  return { country: mainCountryOf(callingCode), number: digits.slice(callingCode.length).trimStart() };
};

/** The stored value as the two controls show it. One that names no country is the number, whole, under `fallback`. */
export function readPhone({
  value,
  countries,
  fallback,
}: {
  readonly value: string;
  readonly countries: readonly PhoneCountry[];
  readonly fallback: string;
}): PhoneParts {
  return splitAtCode(value, countries) ?? { country: fallback, number: value };
}

/** The number's box after an edit. A number written with its own code changes the country and keeps the rest. */
export function editPhoneNumber({
  typed,
  country,
  countries,
}: {
  readonly typed: string;
  readonly country: string;
  readonly countries: readonly PhoneCountry[];
}): PhoneParts {
  return splitAtCode(typed, countries) ?? { country, number: typed };
}

/**
 * The one value the form keeps — `+373 69 123 456` — or `''` while there is no number, since a country alone is not
 * one. A number still being written with its own `+` is kept as it stands.
 */
export function writePhone({
  parts,
  countries,
}: {
  readonly parts: PhoneParts;
  readonly countries: readonly PhoneCountry[];
}): string {
  const number = withPlus(parts.number);
  if (number.startsWith(INTERNATIONAL)) return number;
  const callingCode = countries.find(({ code }) => code === parts.country)?.callingCode;
  if (callingCode === undefined) return number;
  const national = CALLING_CODES_DROPPING_ZERO.has(callingCode) ? number.replace(/^0/u, '').trimStart() : number;
  return national === '' ? '' : `${INTERNATIONAL}${callingCode} ${national}`;
}
