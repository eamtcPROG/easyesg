'use client';

import type { Control, FieldPath, FieldValues } from 'react-hook-form';
import { PhoneField, type PhoneFieldProps } from '../form/phone-field';
import { useBoundField, type BoundRules } from './binding';

/**
 * `PhoneField`, bound to a form — `control` and `name` are enough, as with `FormTextField` (task 286).
 *
 * **It takes the value's own shape rather than `choice`'s**: that one touches the field on every change, since a chosen
 * option is the end of a select's use, and a phone number is typed a digit at a time — it would be judged at its first.
 * The field is touched when the number's box is left, like any other text.
 */
export type FormPhoneFieldProps<TValues extends FieldValues, TName extends FieldPath<TValues>> = Omit<
  PhoneFieldProps,
  'id' | 'error' | 'name' | 'value' | 'onValueChange' | 'onBlur' | 'ref'
> & {
  control: Control<TValues>;
  name: TName;
  /** Validation the FIELD owns. Whether it is a phone number is the api's to judge. Messages arrive localized and
   *  three-part (NFR-79). */
  rules?: BoundRules<TValues, TName>;
};

export function FormPhoneField<TValues extends FieldValues, TName extends FieldPath<TValues>>({
  control,
  name,
  rules,
  ...presentation
}: FormPhoneFieldProps<TValues, TName>) {
  const { id, error, input } = useBoundField({ control, name, rules });
  const { onChange, ...bound } = input;

  return <PhoneField {...presentation} {...bound} onValueChange={onChange} id={id} error={error} />;
}
