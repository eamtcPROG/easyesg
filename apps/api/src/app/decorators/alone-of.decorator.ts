import { ValidateBy, type ValidationArguments } from 'class-validator';

/**
 * Refuses a field given beside another that answers the same question — the *never both* half of *exactly one*
 * (task 312; §12.5.6's task-312 row).
 *
 * **The *never neither* half stays with the other field**, which its own DTO requires where this one is absent
 * (`@ValidateIf`): which of the two is the one to ask for is that request's to say, and one decorator deciding both
 * would leave a caller who sent nothing told about the field it did not need.
 *
 * Shared since the second request that names a thing one of two ways: S-41's, by an address or a code, was the first,
 * and S-39's, by a period or a year to open, repeated its rule word for word.
 */
export const AloneOf = (other: string): PropertyDecorator =>
  ValidateBy({
    name: 'aloneOf',
    constraints: [other],
    validator: {
      validate: (_: unknown, args?: ValidationArguments) =>
        (args?.object as Readonly<Record<string, unknown>> | undefined)?.[other] === undefined,
      defaultMessage: (args) => `${args?.property ?? 'this field'} must not be given with ${other}`,
    },
  });
