'use client';

import { ChevronDown, UserRound } from 'lucide-react';
import { DropdownMenu } from 'radix-ui';
import { Fragment } from 'react';
import { AccountMenuRow, type AccountMenuRowData } from './account-menu-row';
import { GLOBAL_BAR_TONE, type GlobalBarTone } from './global-bar-vocabulary';
import styles from './account-menu.module.css';

/**
 * The global tier's user menu (§4.2), added with `GlobalBar` in task 30.1 and redrawn in task 288.
 *
 * **Part of the Global bar's anatomy rather than a §11.5 row of its own.** §11.5's Navigation enumeration
 * lists the bar and the organization switcher; §4.2 enumerates what the bar contains, and the user
 * menu is one of the three things it names.
 *
 * **Sections, ruled from one another** (task 288): the caller says which rows belong together, and signing out is the
 * last section, alone. What a row may be is `account-menu-row.tsx`'s.
 *
 * **The avatar carries initials since task 140, and the glyph is still what an account with no name gets.** Initials cut
 * from an email address are an identity the product never captured, shown to the person it is wrong about, so `monogram`
 * is `null` rather than a letter wherever no name exists (UX-137) — and the glyph, not a fallback initial, renders there.
 *
 * **The console's corner too, since task 67.1**: `tone` is the band the trigger stands on — `GlobalBar`'s own
 * vocabulary. Its menu holds neither language nor appearance, so it hands in no such row (architecture.md OQ-42).
 *
 * States (§8.1 and §8.1-adjacent control states): rest · hover · focus · open · item highlighted ·
 * current language and chosen appearance, each in both of the avatar's two forms. There is no disabled state —
 * an item a reader may not use is absent from its section rather than shown greyed, which is
 * `WorkspaceNav`'s rule and UX-1's reasoning.
 */
export interface AccountMenuSection {
  readonly key: string;
  readonly rows: readonly AccountMenuRowData[];
}

export interface AccountMenuProps {
  /** Accessible name for the trigger ("Your account"), localized by the app. */
  readonly label: string;
  /** The signed-in address. Still the identity block's second line: two people may share a name
   *  and the address is what says *which* account this is. */
  readonly email: string;
  /**
   * UX-137's derived presentation string. Falls back to the address upstream, so this is never
   * empty and this component never decides what a name is — it is handed one.
   */
  readonly displayName: string;
  /**
   * UX-137's monogram, or `null` where the account has no name. **Not derived here**: the composite
   * collapses to the address when no name is set, and splitting that would show an initial cut from
   * an email — an identity the product never captured, shown to the person it is wrong about.
   */
  readonly monogram: string | null;
  readonly sections: readonly AccountMenuSection[];
  /** The band the trigger stands on. The tenant and public bands are `brand`, the console's `console`. */
  readonly tone?: GlobalBarTone;
}

function Avatar({ monogram }: { readonly monogram: string | null }) {
  return (
    <span aria-hidden="true" className={styles.avatar}>
      {monogram ? (
        <span className={styles.avatarMonogram}>{monogram}</span>
      ) : (
        <UserRound className={styles.avatarGlyph} />
      )}
    </span>
  );
}

export function AccountMenu({
  label,
  email,
  displayName,
  monogram,
  sections,
  tone = GLOBAL_BAR_TONE.BRAND,
}: AccountMenuProps) {
  return (
    // `modal={false}` because this is chrome, not a dialogue: the page behind it stays scrollable
    // and stays visible to a screen reader, which is right for a menu hanging off a header and
    // wrong for the overlay Radix's default gives it. It is also what makes the language submenu
    // usable — a modal root puts `pointer-events: none` on `body` and `auto` on its own layer,
    // and `SubContent` portals as a SIBLING of that layer, so it inherits the `none`. Measured:
    // the browser journey could not click a locale until this was set.
    <DropdownMenu.Root modal={false}>
      {/* **The accessible name carries the visible label AND the address, and the first half is
          WCAG rather than taste.** SC 2.5.3 *Label in Name* is Level A, so NFR-75's 2.2 AA includes
          it: the accessible name must contain the visible label text, or a speech-input user saying
          what they can see does not activate the control. This trigger showed the address and was
          named by it until task 140 made the NAME the visible text — at which point naming it by
          the address alone left *Ana Popescu* in no part of the accessible name, which is the
          criterion failing. `provider-button.tsx` states the same rule in one line.
          The address stays because it is the unique fact: two people may share a display name, and
          *which* account this opens is what a screen reader still needs. It is dropped only where
          the name IS the address — UX-137's no-name fallback — since naming it twice reads as a
          fault rather than as two facts, the identity block's rule one element down. */}
      <DropdownMenu.Trigger
        className={styles.trigger}
        data-tone={tone}
        aria-label={
          displayName === email ? `${label}: ${email}` : `${label}: ${displayName}, ${email}`
        }
      >
        <Avatar monogram={monogram} />
        <span className={styles.triggerName}>{displayName}</span>
        <ChevronDown aria-hidden="true" className={styles.chevron} />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={8} className={styles.menu}>
          {/* `Label`, not an `Item`: it is the identity block the artboard draws at the top, and a
              focusable row that does nothing is a keyboard stop with no destination. */}
          <DropdownMenu.Label className={styles.identity}>
            <Avatar monogram={monogram} />
            <span className={styles.identityText}>
              <span className={styles.identityName}>{displayName}</span>
              {/* Suppressed where the name IS the address, which is the no-name fallback: repeating
                  one string on two lines reads as a rendering fault rather than as two facts. */}
              {displayName === email ? null : <span className={styles.identityEmail}>{email}</span>}
            </span>
          </DropdownMenu.Label>
          {sections.map((section) => (
            <Fragment key={section.key}>
              <DropdownMenu.Separator className={styles.separator} />
              {section.rows.map((row) => (
                <AccountMenuRow key={row.key} row={row} />
              ))}
            </Fragment>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
