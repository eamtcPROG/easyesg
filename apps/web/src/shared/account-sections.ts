import { ROUTES } from '@/lib/routes';

/**
 * The account's two destinations, S-27 and S-28, declared once — `workspace-sections.ts`'s rule for the other half of
 * the rail.
 *
 * **In `shared/` because every way between the two is drawn from it**, rather than two links written in each: the
 * account menu in the band, the compact drawer, the account pages' menu on a phone, and their rail, which the S-27 and
 * S-28 artboards draw below the workspace sections and a rule. Two copies of the pair is how the drawer carried
 * *Credentials* and never *Profile*.
 *
 * `key` is the catalogue key under `chrome.accountMenu` as well as the React key; the label is not here because it is
 * localized, and resolving it is the caller's (UX-79).
 */
export const ACCOUNT_SECTIONS = [
  { key: 'profile', href: ROUTES.ACCOUNT },
  { key: 'credentials', href: ROUTES.ACCOUNT_CREDENTIALS },
] as const;
