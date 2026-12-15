/**
 * How long a generated access code lives (182/145; §12.5.6's task-119 row (2)), held in configuration — or null where
 * the entry cannot be read, which refuses the generation rather than minting a code of no stated end.
 */
export interface AccessCodeLifetime {
  lifetimeMs(): number | null;
}

export const ACCESS_CODE_LIFETIME = Symbol('ACCESS_CODE_LIFETIME');
