'use client';

import { Check, ChevronDown } from 'lucide-react';
import { Select } from 'radix-ui';
import { memo, useId, useState } from 'react';
import type { FocusEventHandler, ReactNode, Ref } from 'react';
import type { PhoneCountry } from './phone-countries';
import { editPhoneNumber, readPhone, writePhone, type PhoneParts } from './phone-number';
import styles from './phone-field.module.css';

/** Moldova, as the boards draw it: the country the product's organizations are registered in. */
const DEFAULT_COUNTRY = 'MD';

/**
 * Phone — §11.5's Form controls entry (task 286): the country's calling code, then the number, in one field's box.
 *
 * **One value, two controls.** The form keeps `+373 69 123 456` and never the two halves, so nothing after it has to
 * join them; `phone-number.ts` is where the halves meet. A chosen country with no number is no value at all, which is
 * what lets the field be optional.
 *
 * **What the reader wrote stays on screen as they wrote it**, zero and spaces included, for as long as it is what the
 * form holds. The box is redrawn from the value only when the value is somebody else's — a record loaded, a form
 * reset — which is a comparison made while rendering rather than an effect that would run a render late.
 *
 * **The two controls have two names**: the picker its own, the number the field's label, and the error and help belong
 * to the number, which is what a summary's link lands on.
 *
 * **The list is data**, from `phoneCountries` — worked out once by the caller, on the server where there is one (its
 * docblock says why). A Radix Select, so typing a letter moves through two hundred names, as in any other select.
 *
 * States (§8.1, the applicable subset): rest, on `--field-border-rest` · hover · focus on either part · the list open,
 * the chosen country ticked · filled · invalid · disabled. A record that cannot be changed shows `ReadOnlyValue`.
 *
 * No text: the label, the picker's name and the three-part error are the caller's, the countries the runtime's.
 */
export interface PhoneFieldProps {
  readonly label: ReactNode;
  /** The picker's accessible name — *Country code*. Localized by the caller. */
  readonly countryLabel: string;
  /** Every country, from `phoneCountries(locale)`. */
  readonly countries: readonly PhoneCountry[];
  /** What the form holds: `+373 69 123 456`, or `''`. */
  readonly value: string;
  readonly onValueChange: (value: string) => void;
  /** The country before one is chosen or read from the value. */
  readonly defaultCountry?: string;
  /** Submitted with an enclosing form, as the one value. */
  readonly name?: string;
  /** Visible by default, one to two sentences (UX-17). */
  readonly help?: ReactNode;
  /** Three-part, localized, from the caller. Renders the invalid state when present. */
  readonly error?: ReactNode;
  /** Stable id of the number's box; also what a summary's link targets. Auto-generated if omitted. */
  readonly id?: string;
  readonly disabled?: boolean;
  readonly required?: boolean;
  /** The number's box — where a refused submit puts focus. */
  readonly ref?: Ref<HTMLInputElement>;
  readonly onBlur?: FocusEventHandler<HTMLInputElement>;
}

export function PhoneField({
  label,
  countryLabel,
  countries,
  value,
  onValueChange,
  defaultCountry = DEFAULT_COUNTRY,
  name,
  help,
  error,
  id,
  disabled,
  required,
  ref,
  onBlur,
}: PhoneFieldProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const helpId = `${fieldId}-help`;
  const errorId = `${fieldId}-error`;

  const [written, setWritten] = useState<PhoneParts>(() => readPhone({ value, countries, fallback: defaultCountry }));
  const parts =
    writePhone({ parts: written, countries }) === value
      ? written
      : readPhone({ value, countries, fallback: defaultCountry });
  const country = countries.find(({ code }) => code === parts.country);

  const write = (next: PhoneParts) => {
    setWritten(next);
    onValueChange(writePhone({ parts: next, countries }));
  };

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={fieldId}>
        {label}
      </label>

      <div className={error ? `${styles.control} ${styles.invalid}` : styles.control}>
        <Select.Root
          value={parts.country}
          onValueChange={(code) => write({ ...parts, country: code })}
          disabled={disabled}
        >
          <Select.Trigger className={styles.country} aria-label={countryLabel}>
            {/* The two letters are drawn and the name is heard: "MD" read aloud is two letters nobody chose. */}
            <Select.Value>
              <span className={styles.chosen}>
                <span className={styles.code} aria-hidden="true">
                  {parts.country}
                </span>
                <span className={styles.visuallyHidden}>{country?.name}</span>
                <span className={styles.callingCode}>{`+${country?.callingCode ?? ''}`}</span>
              </span>
            </Select.Value>
            <Select.Icon className={styles.chevron}>
              <ChevronDown aria-hidden="true" />
            </Select.Icon>
          </Select.Trigger>
          <CountryList countries={countries} />
        </Select.Root>

        <input
          ref={ref}
          id={fieldId}
          className={styles.input}
          type="tel"
          autoComplete="tel"
          value={parts.number}
          onChange={(event) => write(editPhoneNumber({ typed: event.target.value, country: parts.country, countries }))}
          onBlur={onBlur}
          disabled={disabled}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={[error ? errorId : null, help ? helpId : null].filter(Boolean).join(' ') || undefined}
        />
        {name === undefined ? null : <input type="hidden" name={name} value={value} />}
      </div>

      {help ? (
        <span id={helpId} className={styles.help}>
          {help}
        </span>
      ) : null}
      {error ? (
        <span id={errorId} className={styles.error}>
          {error}
        </span>
      ) : null}
    </div>
  );
}

/**
 * The list: a country's name, its code at the line's end, the chosen one ticked as well as tinted (UX-102).
 *
 * **Memoised**, because Radix keeps a closed list's rows rendered — two hundred of them, at every digit typed beside it.
 */
const CountryList = memo(function CountryList({ countries }: { readonly countries: readonly PhoneCountry[] }) {
  return (
    <Select.Portal>
      <Select.Content className={styles.menu} position="popper" align="start" sideOffset={4}>
        <Select.Viewport className={styles.viewport}>
          {countries.map(({ code, callingCode, name }) => (
            <Select.Item key={code} value={code} textValue={name} className={styles.item}>
              <span className={styles.tick}>
                <Select.ItemIndicator className={styles.tickMark}>
                  <Check aria-hidden="true" />
                </Select.ItemIndicator>
              </span>
              <Select.ItemText>{name}</Select.ItemText>
              <span className={styles.itemCode}>{`+${callingCode}`}</span>
            </Select.Item>
          ))}
        </Select.Viewport>
      </Select.Content>
    </Select.Portal>
  );
});
