/**
 * What `@RequiresEntitlement` writes and `EntitlementGuard` reads (task 54.2) — beside neither, so the decorator,
 * which applies the guard, and the guard, which reads the decorator's metadata, do not import each other.
 */
export const REQUIRED_ENTITLEMENT = 'easyesg:required-entitlement';

/**
 * A key chosen by one field of the request body — the export's format, whose two values are two switches. Read
 * before validation, so a value the map does not hold is not judged by the guard: the body's own validation refuses
 * it.
 */
export interface EntitlementKeyByBody {
  readonly byBody: string;
  readonly keys: Readonly<Record<string, string>>;
}

/** A key, or a key chosen by the body. A key is a string because keys are catalogue data (182/68). */
export type RequiredEntitlement = string | EntitlementKeyByBody;
