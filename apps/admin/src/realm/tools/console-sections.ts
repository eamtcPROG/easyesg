import { ADMIN_PERMISSION, ADMIN_ROLE, type AdminPermission, type AdminRole } from '@easyesg/contracts';
import type { ConsoleNavIcon } from '@easyesg/ui';
import {
  Activity,
  Bell,
  Building2,
  Inbox,
  ChartColumn,
  KeyRound,
  Landmark,
  Languages,
  Layers,
  LifeBuoy,
  Search,
  SlidersHorizontal,
  UserCog,
} from 'lucide-react';
import type { Messages } from 'use-intl';

/**
 * Which navigation an operator sees (`design_spec.md` §4.7, §5.2; project owner, 13 Sep 2026; task 67.1).
 *
 * **Their own realm's groups, and only destinations whose screen renders.** actors.md gives PA no
 * billing authority and BO no platform authority, so the other realm's would be a list of refusals —
 * which makes this presentation and never a boundary: `AdminRealmGuard` (task 67.3) is what refuses.
 * And `GlobalTier`'s rule holds for this chrome too: a destination enters the navigation with its
 * screen, and a group with nothing in it is not drawn.
 *
 * **The platform's destinations stand in four groups** (project owner, 22 Dec 2026; task 294), by what the work is
 * about — the organizations and the people asking for help, what readers are shown, the standard, and the console
 * itself — in place of one list that had grown by appending each screen beside the one it served.
 *
 * **A destination can only be declared with a label.** Its `label` is a message key under the
 * catalogue's `realm.chrome.destinations`, which is empty today, so an entry added before its label
 * exists is a type error rather than a blank link. **The full path, not the leaf**, so the chrome
 * resolves it with a plain `t(label)`: a template literal over a key set with no members is `never`,
 * and the first cut, which built one, was refused by both `tsc` and `restrict-template-expressions`.
 */
export const CONSOLE_SECTION = {
  SUPPORT: 'support',
  CONTENT: 'content',
  STANDARD: 'standard',
  ADMINISTRATION: 'administration',
  BILLING: 'billing',
} as const;

export type ConsoleSection = (typeof CONSOLE_SECTION)[keyof typeof CONSOLE_SECTION];

type DestinationLabel = `destinations.${Extract<keyof Messages['realm']['chrome']['destinations'], string>}`;

export interface ConsoleDestination {
  /** The route, which is also the item's stable key. */
  readonly href: string;
  /** A key under `realm.chrome`, resolved by the chrome. */
  readonly label: DestinationLabel;
  /** Its glyph, before its label and alone in the sidebar's icon strip (project owner, 25 Oct 2026). */
  readonly icon: ConsoleNavIcon;
  /**
   * The console permission the screen's reads need (task 67.13). An operator whose roles do not hold it is not shown
   * the destination — presentation, since the api refuses the screen's reads anyway.
   */
  readonly permission?: AdminPermission;
}

export type ConsoleDestinations = Readonly<Record<ConsoleSection, readonly ConsoleDestination[]>>;

/** The groups each privilege level works in (actors.md), in the order the navigation draws them. */
export const SECTIONS_OF_ROLE = {
  [ADMIN_ROLE.PLATFORM_ADMINISTRATOR]: [
    CONSOLE_SECTION.SUPPORT,
    CONSOLE_SECTION.CONTENT,
    CONSOLE_SECTION.STANDARD,
    CONSOLE_SECTION.ADMINISTRATION,
  ],
  [ADMIN_ROLE.BILLING_OPERATOR]: [CONSOLE_SECTION.BILLING],
} as const satisfies Record<AdminRole, readonly ConsoleSection[]>;

/** Every destination with a screen that renders, each group in the order `design_spec.md` §4.7 gives it. */
export const CONSOLE_DESTINATIONS: ConsoleDestinations = {
  [CONSOLE_SECTION.SUPPORT]: [
    // A-02
    {
      href: '/organizations',
      label: 'destinations.organizations',
      icon: Building2,
      permission: ADMIN_PERMISSION.ORGANIZATIONS_READ,
    },
    // A-06
    {
      href: '/metrics',
      label: 'destinations.metrics',
      icon: ChartColumn,
      permission: ADMIN_PERMISSION.METRICS_READ,
    },
    // A-07
    {
      href: '/support-access',
      label: 'destinations.supportAccess',
      icon: LifeBuoy,
      permission: ADMIN_PERMISSION.SUPPORT_ACCESS_READ,
    },
    // A-22
    {
      href: '/support-requests',
      label: 'destinations.supportRequests',
      icon: Inbox,
      permission: ADMIN_PERMISSION.SUPPORT_REQUESTS_MANAGE,
    },
  ],
  [CONSOLE_SECTION.CONTENT]: [
    // A-03
    {
      href: '/content',
      label: 'destinations.content',
      icon: Languages,
      permission: ADMIN_PERMISSION.CONTENT_EDIT,
    },
    // A-23
    {
      href: '/help-searches',
      label: 'destinations.helpSearches',
      icon: Search,
      permission: ADMIN_PERMISSION.CONTENT_EDIT,
    },
    // A-17
    {
      href: '/notification-templates',
      label: 'destinations.notificationCategories',
      icon: Bell,
      permission: ADMIN_PERMISSION.NOTIFICATION_CATEGORIES_MANAGE,
    },
    // A-24
    {
      href: '/platform-status',
      label: 'destinations.platformStatus',
      icon: Activity,
      permission: ADMIN_PERMISSION.PLATFORM_STATUS_PUBLISH,
    },
  ],
  [CONSOLE_SECTION.STANDARD]: [
    // A-04
    {
      href: '/taxonomy',
      label: 'destinations.taxonomy',
      icon: Layers,
      permission: ADMIN_PERMISSION.TAXONOMY_MANAGE,
    },
    // A-05
    {
      href: '/rules',
      label: 'destinations.rules',
      icon: SlidersHorizontal,
      permission: ADMIN_PERMISSION.RULES_MANAGE,
    },
  ],
  [CONSOLE_SECTION.ADMINISTRATION]: [
    // A-08
    {
      href: '/accounts',
      label: 'destinations.accounts',
      icon: UserCog,
      permission: ADMIN_PERMISSION.ACCOUNTS_READ,
    },
    // A-18
    {
      href: '/identity-providers',
      label: 'destinations.identityProviders',
      icon: KeyRound,
      permission: ADMIN_PERMISSION.IDENTITY_PROVIDERS_MANAGE,
    },
    // A-21
    {
      href: '/legal-controller',
      label: 'destinations.legalController',
      icon: Landmark,
      permission: ADMIN_PERMISSION.LEGAL_CONTROLLER_MANAGE,
    },
  ],
  [CONSOLE_SECTION.BILLING]: [],
};

export interface ConsoleSectionData {
  readonly key: ConsoleSection;
  readonly items: readonly ConsoleDestination[];
}

/**
 * The groups to draw for one operator: their realm's, each if it has a destination they may open, and nothing else.
 * Takes the destinations rather than reading the module's own, so the rule is testable before any
 * destination exists.
 */
export const consoleSectionsFor = ({
  role,
  permissions,
  destinations,
}: {
  readonly role: AdminRole;
  /** What the operator's roles hold (task 67.13) — a destination needing another permission is left out. */
  readonly permissions: readonly AdminPermission[];
  readonly destinations: ConsoleDestinations;
}): readonly ConsoleSectionData[] => {
  return SECTIONS_OF_ROLE[role].flatMap((section) => {
    const items = destinations[section].filter(
      (destination) => destination.permission === undefined || permissions.includes(destination.permission),
    );
    return items.length === 0 ? [] : [{ key: section, items }];
  });
};
