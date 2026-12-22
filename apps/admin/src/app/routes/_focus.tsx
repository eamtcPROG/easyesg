import { BrandMark, FOCUS_MEASURE, FocusShell } from '@easyesg/ui';
import { Outlet, createFileRoute } from '@tanstack/react-router';

/**
 * Focus layout — one task, no navigation (design_spec.md §4.6), on the same `FocusShell`
 * archetype the tenant identity screens use (UX-89 — the inventory, not a copy).
 *
 * **The band holds the wordmark alone** (task 294; project owner, 22 Dec 2026). *"A separate realm, and it says so"* is
 * the card's first line, *Administrarea platformei* over the title, and an invitation's first sentence — both read
 * before any credential is typed; until then a mono chip and the host in the band said it.
 *
 * Pathless: the group establishes a layout, not a URL segment, so A-01 lives at `/sign-in`.
 * It is a sibling of `_realm`, not a parent, because the whole point of the archetype is that
 * the console chrome is absent. No footer, deliberately: the console has no language switcher
 * (OQ-42) and its legal surface is the tenant site's.
 */
export const Route = createFileRoute('/_focus')({
  component: FocusLayout,
});

function FocusLayout() {
  return (
    <FocusShell brand={<BrandMark />} measure={FOCUS_MEASURE.CARD}>
      <Outlet />
    </FocusShell>
  );
}
