import type { ConsoleOperator } from '../../tools/console-operator';
import { BrandMark, ConsoleDrawer, ConsoleNav, GLOBAL_BAR_TONE, GlobalBar, MAIN_CONTENT_ID } from '@easyesg/ui';
import { Link, useLocation } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import { CONSOLE_DESTINATIONS, consoleSectionsFor } from '../../tools/console-sections';
import { ConsoleLink } from '~/shared/console-link';
import { ConsoleAccount } from './console-account';
import { useSidebarCollapsed } from './use-sidebar-collapsed';

/**
 * The console chrome (task 67.1; `design_spec.md` §5.2), as the design review drew it on every signed-in frame (task
 * 294): the Global bar in the console's tone above a row of the side navigation and the screen.
 *
 * **Every part is the inventory's** (UX-89) — `GlobalBar` with `GLOBAL_BAR_TONE.CONSOLE`,
 * `ConsoleNav`, `AccountMenu` through `ConsoleAccount` — and what this file adds is the composition:
 * which realm the bar names, which groups the navigation holds, and the landmark the screen renders
 * into.
 *
 * **The bar names the realm, not a person**, in words beside the wordmark; an administrator account holds an address
 * and a role, so the bar says the role and the account menu the address. The chip that said it a second time went with
 * the dark surface (project owner, 22 Dec 2026).
 *
 * **The navigation carries what renders, and only the operator's own realm** — both rules are
 * `console-sections.ts`'s, with their reasons.
 *
 * **No organization selector, and there must never be one** (D-5, `apps/admin/CLAUDE.md`).
 *
 * **The page's ground and insets are `<main>`'s** (task 294; §5.2's *one page frame*), so no screen states them and none
 * can differ; `ScreenPage` is what stands inside.
 *
 * **The navigation is a collapsible sidebar** (project owner, 25 Oct 2026; UX-77 as amended that day): at `wide` the
 * full sidebar, which the operator may fold to its icon strip — the choice kept in this browser by
 * `useSidebarCollapsed` — and from `medium` to `wide` the strip, which lays the full sidebar over the page. Below
 * `medium` it is not drawn and `ConsoleDrawer`'s menu control leads the bar, opening the same sections. There the bar
 * keeps the wordmark and the account corner, and the realm moves onto the drawer's line under
 * its head, so it is one tap away rather than squeezed out of a 390px band, which is UX-76's rule for anything a narrow
 * frame cannot hold. The account stays in the bar.
 *
 * **The frame does not scroll; the screen does** (the owner's review of task 170: *the header is not
 * scrollable, the interaction area is*). The chrome is the viewport's height, the bar keeps its place, the
 * navigation scrolls on its own when it is taller than the frame, and `<main>` is the one region a page's
 * content scrolls in — so a long log never takes the bar or the destinations off screen. `<main>` is also
 * what the router scrolls back to the top on a change of screen (`providers.tsx`'s
 * `scrollToTopSelectors`), since the window no longer scrolls at all.
 */
export function ConsoleChrome({
  account,
  children,
}: {
  readonly account: ConsoleOperator;
  readonly children: ReactNode;
}) {
  const t = useTranslations('realm.chrome');
  const pathname = useLocation({ select: (location) => location.pathname });
  const [collapsed, setCollapsed] = useSidebarCollapsed();

  const sections = consoleSectionsFor({
    role: account.role,
    permissions: account.permissions,
    destinations: CONSOLE_DESTINATIONS,
  }).map(
    (section) => ({
      key: section.key,
      heading: t(`sections.${section.key}`),
      items: section.items.map((item) => ({ key: item.href, href: item.href, label: t(item.label), icon: item.icon })),
    }),
  );
  // A sub-screen marks its parent — the artboard's *Validation rules* lights *Factor sets & rules* — so
  // a destination is current at its own address and at any address beneath it.
  const isActive = (item: { readonly href: string }) =>
    pathname === item.href || pathname.startsWith(`${item.href}/`);
  const realm = t(`realm.${account.role}`);

  return (
    <div className="flex h-dvh flex-col">
      <GlobalBar
        tone={GLOBAL_BAR_TONE.CONSOLE}
        label={t('bar')}
        brand={
          <span className="flex min-w-0 items-center gap-[var(--space-4)]">
            <ConsoleDrawer
              label={t('nav')}
              openLabel={t('menuOpen')}
              closeLabel={t('menuClose')}
              brand={<BrandMark />}
              realm={<span className="truncate">{realm}</span>}
              sections={sections}
              isActive={isActive}
              linkComponent={ConsoleLink}
            />
            <Link to="/" aria-label={t('home')}>
              <BrandMark />
            </Link>
            <span className="hidden items-center gap-[var(--space-4)] sm:flex">
              <span aria-hidden="true" className="h-[var(--space-5)] w-px bg-[var(--consolebar-divider)]" />
              <span className="t-caption text-[var(--consolebar-text-muted)]">{realm}</span>
            </span>
          </span>
        }
        actions={<ConsoleAccount account={account} />}
      />
      <div className="flex min-h-0 flex-1">
        <ConsoleNav
          label={t('nav')}
          sections={sections}
          isActive={isActive}
          linkComponent={ConsoleLink}
          collapsed={collapsed}
          onCollapsedChange={setCollapsed}
          collapseLabel={t('menuCollapse')}
          expandLabel={t('menuExpand')}
        />
        <main
          id={MAIN_CONTENT_ID}
          tabIndex={-1}
          className="min-w-0 flex-1 overflow-y-auto overscroll-contain bg-[var(--surface-sunken)] px-[var(--console-frame-inline)] py-[var(--console-frame-block)]"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
