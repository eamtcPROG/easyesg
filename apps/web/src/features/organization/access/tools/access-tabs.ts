import type { AccountMembership } from '@easyesg/contracts';
import { isFirm, isMonitor } from '@/lib/membership';
import { ROUTES, type RoutePath } from '@/lib/routes';

/**
 * S-16's four views (project owner, 21 Dec 2026, task 289; `design_spec.md` S-16) — each an address, so a tab is a link
 * and a reload keeps the view.
 */
export const ACCESS_TAB = {
  PEOPLE: 'people',
  ADVISORS: 'advisors',
  MONITORING: 'monitoring',
  SUPPORT: 'support',
} as const;

export type AccessTab = (typeof ACCESS_TAB)[keyof typeof ACCESS_TAB];

export const ACCESS_TAB_HREF: Readonly<Record<AccessTab, RoutePath>> = {
  [ACCESS_TAB.PEOPLE]: ROUTES.ORGANIZATION_USERS,
  [ACCESS_TAB.ADVISORS]: ROUTES.ORGANIZATION_ADVISORS,
  [ACCESS_TAB.MONITORING]: ROUTES.ORGANIZATION_MONITORING,
  [ACCESS_TAB.SUPPORT]: ROUTES.ORGANIZATION_SUPPORT_ACCESS,
};

/**
 * Whether the organization can be a firm's or a monitoring organization's client — it reports for itself. A firm or a
 * monitoring organization is nobody's client (FR-186, FR-209), so *Advisors* and *Monitoring* have nothing to say to it.
 */
export const mayBeClient = (membership: AccountMembership | null): boolean => !isFirm(membership) && !isMonitor(membership);

/** The views an organization has, in the row's order. */
export const accessTabsFor = (membership: AccountMembership | null): readonly AccessTab[] =>
  mayBeClient(membership) ? Object.values(ACCESS_TAB) : [ACCESS_TAB.PEOPLE, ACCESS_TAB.SUPPORT];

/** The view an address is, or `null` for an address that is none of them. `pathname` carries no locale. */
export const accessTabOf = (pathname: string): AccessTab | null =>
  Object.values(ACCESS_TAB).find((tab) => ACCESS_TAB_HREF[tab] === pathname) ?? null;
