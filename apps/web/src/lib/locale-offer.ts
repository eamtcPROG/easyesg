import { SOURCE_LOCALE, offeredLocales, type Locale } from '@easyesg/i18n';

/**
 * `GET /locales`' answer read (task 252; `architecture.md` §12.5.6's task-252 row (1)) — the offered locales, kept to
 * the build's registry and its order by `@easyesg/i18n`'s own `offeredLocales`, so a code the api names that this
 * bundle has no catalogue for is not offered here either. **`null` for anything that cannot be the offer** — not a list
 * of strings, or a list without the source locale, which the api always offers — and the caller falls back to every
 * built locale (row (2)): an unreadable answer must not shrink the interface to Romanian.
 */
export function readLocaleOffer(value: unknown): readonly Locale[] | null {
  if (typeof value !== 'object' || value === null || !('locales' in value)) return null;
  const { locales } = value;
  if (!Array.isArray(locales) || !locales.every((code): code is string => typeof code === 'string')) return null;
  const offered = offeredLocales({ registered: locales });
  return offered.includes(SOURCE_LOCALE) ? offered : null;
}
