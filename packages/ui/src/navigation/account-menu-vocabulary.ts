/**
 * The account menu's closed sets (task 288). **Directive-free**, so a Server Component reads the values rather than
 * client references (`packages/ui/CLAUDE.md`'s vocabulary trap).
 */

/** What a row of the menu is: somewhere to go or something to do, a set of addresses, or a value chosen in place. */
export const ACCOUNT_MENU_ROW = { ITEM: 'item', LINKS: 'links', CHOICE: 'choice' } as const;

export type AccountMenuRowKind = (typeof ACCOUNT_MENU_ROW)[keyof typeof ACCOUNT_MENU_ROW];

/** Which picture leads a row. Named by what the row is about; which glyph draws it is this package's. */
export const ACCOUNT_MENU_ICON = {
  HELP: 'help',
  PROFILE: 'profile',
  CREDENTIALS: 'credentials',
  LANGUAGE: 'language',
  APPEARANCE: 'appearance',
  SUPPORT: 'support',
  SIGN_OUT: 'sign-out',
} as const;

export type AccountMenuIcon = (typeof ACCOUNT_MENU_ICON)[keyof typeof ACCOUNT_MENU_ICON];
