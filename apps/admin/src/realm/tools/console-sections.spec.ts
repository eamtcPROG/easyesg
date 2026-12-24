import { ADMIN_PERMISSION, ADMIN_ROLE } from '@easyesg/contracts';
import { Building2, Landmark, UserCog } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { CONSOLE_DESTINATIONS, consoleSectionsFor, type ConsoleDestinations } from './console-sections';

const EVERY_PERMISSION = Object.values(ADMIN_PERMISSION);

/**
 * The console nav's two rules (tasks 67.1, 294): an operator sees their own realm's groups, and a group
 * is drawn only when it has a destination that renders.
 *
 * **The billing label is cast**, because a destination's label is typed as a catalogue key and no
 * billing destination has one yet — the guarantee `console-sections.ts` states. Section keys are asserted as literals:
 * they are the catalogue's `sections.*` keys, and a renamed value must fail here.
 */
const DESTINATIONS: ConsoleDestinations = {
  support: [{ href: '/organizations', label: 'destinations.organizations', icon: Building2 }],
  content: [],
  standard: [],
  administration: [{ href: '/accounts', label: 'destinations.accounts', icon: UserCog }],
  billing: [{ href: '/billing/reconciliation', label: 'destinations.reconciliation' as never, icon: Landmark }],
};

/** What an operator sees, as the headings and the addresses beneath each. */
const drawn = (sections: ReturnType<typeof consoleSectionsFor>) =>
  sections.map((section) => [section.key, section.items.map((item) => item.href)]);

describe('consoleSectionsFor (§5.2)', () => {
  it('shows a Platform Administrator the platform’s groups that hold something, and no billing', () => {
    expect(
      consoleSectionsFor({ role: ADMIN_ROLE.PLATFORM_ADMINISTRATOR, permissions: EVERY_PERMISSION, destinations: DESTINATIONS }),
    ).toEqual([
      { key: 'support', items: DESTINATIONS.support },
      { key: 'administration', items: DESTINATIONS.administration },
    ]);
  });

  it('shows a Billing Operator the billing group, and only that', () => {
    expect(
      consoleSectionsFor({ role: ADMIN_ROLE.BILLING_OPERATOR, permissions: [], destinations: DESTINATIONS }),
    ).toEqual([{ key: 'billing', items: DESTINATIONS.billing }]);
  });

  it('draws no group for a realm with no destination, even when the other realm has one', () => {
    expect(
      consoleSectionsFor({
        role: ADMIN_ROLE.BILLING_OPERATOR,
        permissions: [],
        destinations: { ...DESTINATIONS, billing: [] },
      }),
    ).toEqual([]);
  });

  /** **The chrome carries what renders, as shipped**: the next screen changes this deliberately, with its destination. */
  it('shows a Platform Administrator every platform screen in its four groups, and a Billing Operator nothing', () => {
    expect(
      drawn(
        consoleSectionsFor({
          role: ADMIN_ROLE.PLATFORM_ADMINISTRATOR,
          permissions: EVERY_PERMISSION,
          destinations: CONSOLE_DESTINATIONS,
        }),
      ),
    ).toEqual([
      ['support', ['/organizations', '/metrics', '/support-access', '/support-requests']],
      ['content', ['/content', '/help-searches', '/notification-templates', '/platform-status']],
      ['standard', ['/taxonomy', '/rules']],
      ['administration', ['/accounts', '/identity-providers', '/legal-controller']],
    ]);
    expect(
      consoleSectionsFor({ role: ADMIN_ROLE.BILLING_OPERATOR, permissions: [], destinations: CONSOLE_DESTINATIONS }),
    ).toEqual([]);
  });

  /** A destination that asks for no permission would be shown to everybody, and its screen refuse most of them. */
  it('asks a permission of every destination', () => {
    const permissions = Object.values(CONSOLE_DESTINATIONS).flatMap((items) => items.map((item) => item.permission));
    expect(permissions).toHaveLength(13);
    expect(permissions).not.toContain(undefined);
  });

  it('leaves out a destination the operator’s roles do not open, and a group when none is left (task 67.13)', () => {
    const permitted = (permissions: Parameters<typeof consoleSectionsFor>[0]['permissions']) =>
      drawn(
        consoleSectionsFor({
          role: ADMIN_ROLE.PLATFORM_ADMINISTRATOR,
          permissions,
          destinations: CONSOLE_DESTINATIONS,
        }),
      );

    expect(permitted([ADMIN_PERMISSION.CONTENT_EDIT])).toEqual([['content', ['/content', '/help-searches']]]);
    expect(permitted([ADMIN_PERMISSION.ORGANIZATIONS_READ, ADMIN_PERMISSION.TAXONOMY_MANAGE])).toEqual([
      ['support', ['/organizations']],
      ['standard', ['/taxonomy']],
    ]);
  });
});
