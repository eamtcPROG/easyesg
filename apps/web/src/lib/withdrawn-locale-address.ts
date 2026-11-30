import { isLocale, type Locale } from '@easyesg/i18n';

/**
 * Where an address in a locale the platform does not offer goes instead (task 252; `architecture.md` §12.5.6's task-252
 * row (2)): **the same address in the source locale**, which `localePrefix: 'as-needed'` serves unprefixed — `/ru/reports`
 * to `/reports`, `/ru` to `/`. `null` for every other address: one prefixed with an offered locale, or with none.
 *
 * Only a *built* locale's prefix is judged. A first segment that is no locale at all is the source locale's address
 * already, and next-intl routes it.
 */
export function withdrawnLocaleAddress(input: {
  readonly pathname: string;
  readonly offered: readonly Locale[];
}): string | null {
  const [first, ...rest] = input.pathname.split('/').filter(Boolean);
  if (!isLocale(first) || input.offered.includes(first)) return null;
  return `/${rest.join('/')}`;
}
