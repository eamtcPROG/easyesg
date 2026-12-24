/**
 * The help routes' address as each section reads it (Stage 4's close review, `shell-composes-only`): the route hands on
 * `searchParams` unawaited and the section that reads it awaits it, so a parameter's conversion lives with its reader.
 *
 * In the help's `shared/` because S-32, S-33 and S-34 each read their address by it.
 */
export type HelpSearchParams = Promise<Record<string, string | string[] | undefined>>;

/** One parameter as the address gives it — a repeated one names no single value, so it reads as absent. */
export const addressValue = (value: string | string[] | undefined): string | undefined =>
  typeof value === 'string' ? value : undefined;
