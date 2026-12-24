import {
  ChevronRight,
  CircleQuestionMark,
  Globe,
  KeyRound,
  LifeBuoy,
  LogOut,
  SunMoon,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { DropdownMenu } from 'radix-ui';
import type { ReactNode } from 'react';
import { ACCOUNT_MENU_ICON, ACCOUNT_MENU_ROW, type AccountMenuIcon } from './account-menu-vocabulary';
import styles from './account-menu.module.css';

/**
 * One row of the account menu (task 288; `design_spec.md` §4.2) — its icon, its name, and what pressing it does.
 *
 * **Three kinds and no fourth.** An *item* goes somewhere or does something, on an element of the caller's. *Links* is a
 * set of addresses behind a submenu, the language's: each is the app's own locale-aware anchor. A *choice* is a value kept
 * where it is chosen, the appearance's: its options are radio items, so a screen reader hears which one holds, and
 * **choosing leaves the menu open**, because the page behind it changes and a reader may want to try the other.
 *
 * **The caller renders the element and this puts the content in it** (`render`), so the icon and the name are drawn once
 * here while the anchor stays the app's router's (`packages/ui/CLAUDE.md`'s router trap).
 */
export interface AccountMenuItem {
  readonly kind: typeof ACCOUNT_MENU_ROW.ITEM;
  /** Stable across renders and locales — the destination, not the label. */
  readonly key: string;
  readonly icon: AccountMenuIcon;
  readonly label: string;
  /** The caller's element around the row's content: a locale-aware anchor, or a button bound to an action. */
  readonly render: (content: ReactNode) => ReactNode;
}

export interface AccountMenuLinks {
  readonly kind: typeof ACCOUNT_MENU_ROW.LINKS;
  readonly key: string;
  readonly icon: AccountMenuIcon;
  readonly label: string;
  readonly links: readonly {
    readonly key: string;
    readonly label: string;
    readonly current: boolean;
    readonly render: (content: ReactNode) => ReactNode;
  }[];
}

export interface AccountMenuChoice {
  readonly kind: typeof ACCOUNT_MENU_ROW.CHOICE;
  readonly key: string;
  readonly icon: AccountMenuIcon;
  readonly label: string;
  readonly options: readonly { readonly value: string; readonly label: string }[];
  readonly chosen: string;
  readonly onChoose: (value: string) => void;
}

export type AccountMenuRowData = AccountMenuItem | AccountMenuLinks | AccountMenuChoice;

const GLYPH: Readonly<Record<AccountMenuIcon, LucideIcon>> = {
  [ACCOUNT_MENU_ICON.HELP]: CircleQuestionMark,
  [ACCOUNT_MENU_ICON.PROFILE]: UserRound,
  [ACCOUNT_MENU_ICON.CREDENTIALS]: KeyRound,
  [ACCOUNT_MENU_ICON.LANGUAGE]: Globe,
  [ACCOUNT_MENU_ICON.APPEARANCE]: SunMoon,
  [ACCOUNT_MENU_ICON.SUPPORT]: LifeBuoy,
  [ACCOUNT_MENU_ICON.SIGN_OUT]: LogOut,
};

function RowName({ icon, label }: { readonly icon: AccountMenuIcon; readonly label: string }) {
  const Glyph = GLYPH[icon];
  return (
    <>
      <Glyph aria-hidden="true" className={styles.rowIcon} />
      <span className={styles.rowName}>{label}</span>
    </>
  );
}

/** The submenu a *links* or a *choice* row opens, with the value that holds now at the row's end. */
function RowSubmenu({
  row,
  value,
  children,
}: {
  readonly row: AccountMenuLinks | AccountMenuChoice;
  readonly value: string | undefined;
  readonly children: ReactNode;
}) {
  return (
    <DropdownMenu.Sub>
      <DropdownMenu.SubTrigger className={styles.item}>
        <RowName icon={row.icon} label={row.label} />
        <span className={styles.itemValue}>
          {value}
          <ChevronRight aria-hidden="true" className={styles.chevron} />
        </span>
      </DropdownMenu.SubTrigger>
      <DropdownMenu.Portal>
        <DropdownMenu.SubContent sideOffset={4} className={styles.submenu}>
          {children}
        </DropdownMenu.SubContent>
      </DropdownMenu.Portal>
    </DropdownMenu.Sub>
  );
}

export function AccountMenuRow({ row }: { readonly row: AccountMenuRowData }) {
  if (row.kind === ACCOUNT_MENU_ROW.ITEM) {
    return (
      <DropdownMenu.Item asChild className={styles.item}>
        {row.render(<RowName icon={row.icon} label={row.label} />)}
      </DropdownMenu.Item>
    );
  }

  if (row.kind === ACCOUNT_MENU_ROW.LINKS) {
    return (
      <RowSubmenu row={row} value={row.links.find((link) => link.current)?.label}>
        {row.links.map((link) => (
          <DropdownMenu.Item key={link.key} asChild className={styles.item} data-current={link.current || undefined}>
            {link.render(link.label)}
          </DropdownMenu.Item>
        ))}
      </RowSubmenu>
    );
  }

  return (
    <RowSubmenu row={row} value={row.options.find((option) => option.value === row.chosen)?.label}>
      <DropdownMenu.RadioGroup value={row.chosen} onValueChange={row.onChoose} aria-label={row.label}>
        {row.options.map((option) => (
          <DropdownMenu.RadioItem
            key={option.value}
            value={option.value}
            className={styles.item}
            data-current={option.value === row.chosen || undefined}
            onSelect={(event) => event.preventDefault()}
          >
            {option.label}
          </DropdownMenu.RadioItem>
        ))}
      </DropdownMenu.RadioGroup>
    </RowSubmenu>
  );
}
