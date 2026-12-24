import type { Locale } from '@easyesg/i18n';
import type { SwitcherLocale } from '@easyesg/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useOfferedLocales } from './offered-locales';

/**
 * The locale this page is read in, and every offered locale named in its own language — what each
 * of the chrome's language choices draws (task 158). **Offered since task 252**: the locales a dynamic
 * group read from the platform's registration, or every built one in the public zone (`offered-locales.tsx`;
 * §12.5.6's task-252 row (3)).
 *
 * **In `shared/` because more than one sibling reads it**: `account-corner.tsx`, `workspace-drawer.tsx`,
 * `public-drawer-menu.tsx` and `locale-choice-menu.tsx`. Each took the pair as props, resolved by the component above
 * it, and each of those callers wrote its own `LOCALES.map` — an operation over a vocabulary retyped per caller, which
 * is the shape the root `CLAUDE.md`'s vocabulary rule says belongs in one place.
 *
 * **An array rather than a lookup**, so no caller reads the registry or needs a fallback for a code the
 * catalogue is missing: a bare `ro` rendered where *Română* belongs is the silent wrong answer a
 * `?? code` would produce. The key is typed over `Locale`, so a registered locale the catalogue does not
 * name fails `pnpm typecheck` here rather than rendering a blank in a menu.
 */
export function useLocaleNames(): {
  readonly locale: Locale;
  readonly locales: readonly SwitcherLocale<Locale>[];
} {
  const t = useTranslations('chrome.locales');
  return { locale: useLocale(), locales: useOfferedLocales().map((code) => ({ code, label: t(code) })) };
}
