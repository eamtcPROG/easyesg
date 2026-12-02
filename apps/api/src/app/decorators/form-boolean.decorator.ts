import { Transform } from 'class-transformer';

/** How a multipart part spells a boolean — HTML forms and `FormData` send text. */
const FORM_BOOLEAN = { TRUE: 'true', FALSE: 'false' } as const;

/**
 * Reads a boolean that may arrive as JSON or as a multipart part (task 238) — `POST /support/requests` takes either, and a
 * part is always text. `'true'` and `'false'` become the booleans; anything else passes through for `@IsBoolean()` to
 * refuse with its own message, as `Trim` leaves a non-string to `@IsString()`.
 */
export const FormBoolean = (): PropertyDecorator =>
  Transform(({ value }: { value: unknown }) => {
    if (value === FORM_BOOLEAN.TRUE) return true;
    if (value === FORM_BOOLEAN.FALSE) return false;
    return value;
  });
