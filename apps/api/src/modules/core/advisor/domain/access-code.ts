import { createHash, randomInt } from 'node:crypto';

/**
 * The access code a company gives an advisory firm (task 119.5; FR-192, UC-198; §12.5.6's task-119 row, *the code*).
 * Framework-free; `node:crypto` is a runtime primitive, as `recovery-code.ts` says of itself.
 *
 * **Twelve characters of Crockford's base32, sixty random bits.** A person reads it to a bookkeeper, or pastes it into
 * a message, and the firm retypes it — so it is shorter than a recovery code, which must survive a stolen dump for as
 * long as it sits unused. This one lives seven days at most (row (2)), is spent by its first use (row (3)), and only an
 * authenticated, throttled firm can present one: 2^60 guesses is not an attack anyone mounts through a request route.
 *
 * **Stored as SHA-256, never as itself** (OQ-26 (7)): the generation's answer is the one place the code exists.
 */

/** Twelve characters ≈ 60 bits over the alphabet below. */
const CODE_LENGTH = 12;

/** How the code is shown and expected back: three groups of four. */
const GROUP_SIZE = 4;

/**
 * Crockford's base32 — RFC 4648's alphabet minus `I`, `L`, `O` and `U`, the characters a person misreads, which
 * `normaliseAccessCode` folds back in so a code read aloud or retyped is admitted rather than taken for a spent one.
 */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** `randomInt` rather than a modulo over bytes: rejection-sampled, so unbiased whatever the alphabet. */
export const mintAccessCode = (): string =>
  Array.from({ length: CODE_LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

/** Grouped for reading; the groups are presentation and never reach the hash. */
export const formatAccessCode = (code: string): string =>
  (code.match(new RegExp(`.{1,${GROUP_SIZE}}`, 'gu')) ?? []).join('-');

/**
 * What the firm typed, reduced to what was minted — applied before hashing on both sides, so the two cannot disagree:
 * case and separators dropped, `O` read as `0`, `I` and `L` as `1`.
 */
export const normaliseAccessCode = (input: string): string =>
  input
    .toUpperCase()
    .replace(/[^0-9A-Z]/gu, '')
    .replace(/O/gu, '0')
    .replace(/[IL]/gu, '1');

/**
 * Whether what was typed can be a code at all once normalised — twelve characters of the alphabet. The DTO refuses
 * anything else as malformed; a well-formed code naming nothing is answered as a match is (`RequestAdvisorAccess`).
 */
export const isAccessCodeShaped = (input: string): boolean =>
  new RegExp(`^[${ALPHABET}]{${CODE_LENGTH}}$`, 'u').test(normaliseAccessCode(input));

/** The stored and bound form: the normalised code's SHA-256, in hex — what `app.current_access_code` carries. */
export const accessCodeHash = (code: string): string =>
  createHash('sha256').update(normaliseAccessCode(code), 'utf8').digest('hex');
