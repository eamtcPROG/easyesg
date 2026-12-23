'use client';

import { isAppearance } from '@easyesg/contracts';
import { ACCOUNT_MENU_ICON, ACCOUNT_MENU_ROW, AccountMenu, type AccountMenuIcon } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { Link, usePathname } from '@/i18n/navigation';
import { useAppearance } from '@/features/appearance/components/appearance-provider';
import { useSignOut } from '@/features/identity/shared/components/sign-out-provider';
import { ACCOUNT_SECTIONS } from './account-sections';
import styles from './global-tier.module.css';
import { HelpCentreLink } from './help-centre-link';
import { SupportLink } from './support-link';
import { useAppearanceChoices } from './use-appearance-choices';
import { useLocaleNames } from './use-locale-names';

/**
 * The global tier's account corner (task 30.1) — §4.2's user menu: the account's own screens, the interface's language and
 * appearance, support, and signing out alone at its foot (task 288).
 *
 * **A Client Component for one reason, and it is the same one `LocaleChoice` has:** language is URL
 * state (`routing.ts`), so choosing one is a link to *this* address in another locale, and the
 * current address is knowable only in the browser. The account arrives as props, because only the
 * server reads the session (AD-9).
 *
 * **Its words are its own** (task 158): `useTranslations('chrome')`, against the catalogue the root
 * provider already serves every page. They used to arrive as a `labels` prop resolved by `GlobalTier`,
 * so that *"the `chrome` catalogue never reaches the bundle"* — a reason task 99's single provider had
 * already ended; `architecture.md` §12.5.6's task-158 row records the rule that replaced it.
 *
 * **Sign-out is a form outside the menu, associated by id** — and since task 93 that form is the
 * `(app)` layout's, in `SignOutProvider`, which the drawer's control shares. Radix portals the menu to
 * `document.body`, so a `<form>` wrapping the item would be a form element inside `role="menu"`, which
 * ARIA does not admit — and a `<form>` between `Content` and `Item` is the shape that reads fine and
 * announces wrongly. HTML's `form` attribute associates a submit button with a form anywhere in the
 * document, which is exactly the case it exists for, and it is what still signs a reader out before
 * hydration.
 *
 * **Once hydrated the press is handed over, and that is what the implicit submission could never
 * do.** A click on a `type="submit"` button submits as the click's *default action*, after the
 * handlers; selecting a Radix menu item closes the menu in one of those handlers, so React unmounts
 * the portal — button included — before the default action runs. Nothing errors: the menu closes
 * and the person stays signed in, which is the worst shape a sign-out defect can take. The handler
 * therefore cancels the default and asks the provider, which is above the menu and so outlives its
 * closing — and being above it is also what lets a sign-out wait for unsent answers (UX-37, task 93).
 * The race was found by `e2e/web/global-tier.spec.ts`, which exists for it; no unit test and no type
 * could have seen it.
 *
 * **In `shared/` beside `global-tier.tsx`**, whose corner it is.
 */

export interface AccountCornerProps {
  readonly email: string;
  /** UX-137's derived pair, computed once by the api and carried on the session. */
  readonly displayName: string;
  readonly monogram: string | null;
}

const SECTION_ICON: Readonly<Record<(typeof ACCOUNT_SECTIONS)[number]['key'], AccountMenuIcon>> = {
  profile: ACCOUNT_MENU_ICON.PROFILE,
  credentials: ACCOUNT_MENU_ICON.CREDENTIALS,
};

export function AccountCorner({ email, displayName, monogram }: AccountCornerProps) {
  const t = useTranslations('chrome');
  const { formId, requestSignOut } = useSignOut();
  const { locale, locales } = useLocaleNames();
  const { appearance, choose } = useAppearance();
  const appearances = useAppearanceChoices();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // The query string travels with the switch (UX-4: the address restores the state), which on this
  // tier is a filtered Index or a paginated list rather than a token — but the rule is the address,
  // not what happens to be in it.
  const query = searchParams.toString();
  const target = query ? `${pathname}?${query}` : pathname;

  return (
    <AccountMenu
      label={t('accountMenu.label')}
      email={email}
      displayName={displayName}
      monogram={monogram}
      sections={[
        {
          key: 'account',
          rows: [
            // First, as in every chrome (UX-109), and drawn only where the band has no room for its own (task 287).
            {
              kind: ACCOUNT_MENU_ROW.ITEM,
              key: 'help',
              icon: ACCOUNT_MENU_ICON.HELP,
              label: t('helpCentre'),
              render: (content) => <HelpCentreLink className={styles.menuHelp}>{content}</HelpCentreLink>,
            },
            // S-27 and S-28, the global tier's way to them (`design_spec.md` S-27's and S-28's entry points) — the pair
            // the account rail and the compact drawer read too.
            ...ACCOUNT_SECTIONS.map((section) => ({
              kind: ACCOUNT_MENU_ROW.ITEM,
              key: section.key,
              icon: SECTION_ICON[section.key],
              label: t(`accountMenu.${section.key}`),
              render: (content: ReactNode) => <Link href={section.href}>{content}</Link>,
            })),
            {
              kind: ACCOUNT_MENU_ROW.LINKS,
              key: 'language',
              icon: ACCOUNT_MENU_ICON.LANGUAGE,
              label: t('language'),
              links: locales.map((entry) => ({
                key: entry.code,
                label: entry.label,
                current: entry.code === locale,
                render: (content) => (
                  <Link href={target} locale={entry.code}>
                    {content}
                  </Link>
                ),
              })),
            },
            {
              kind: ACCOUNT_MENU_ROW.CHOICE,
              key: 'appearance',
              icon: ACCOUNT_MENU_ICON.APPEARANCE,
              label: t('appearance.label'),
              options: appearances,
              chosen: appearance,
              onChoose: (value) => {
                if (isAppearance(value)) choose(value);
              },
            },
          ],
        },
        {
          key: 'support',
          rows: [
            {
              kind: ACCOUNT_MENU_ROW.ITEM,
              key: 'support',
              icon: ACCOUNT_MENU_ICON.SUPPORT,
              label: t('accountMenu.support'),
              render: (content) => <SupportLink>{content}</SupportLink>,
            },
          ],
        },
        {
          key: 'leave',
          rows: [
            {
              kind: ACCOUNT_MENU_ROW.ITEM,
              key: 'sign-out',
              icon: ACCOUNT_MENU_ICON.SIGN_OUT,
              label: t('accountMenu.signOut'),
              render: (content) => (
                <button
                  type="submit"
                  form={formId}
                  onClick={(event) => {
                    event.preventDefault();
                    requestSignOut();
                  }}
                >
                  {content}
                </button>
              ),
            },
          ],
        },
      ]}
    />
  );
}
