import { Outlet, createFileRoute, redirect } from '@tanstack/react-router';
import { ConsoleChrome } from '~/realm/components/chrome/console-chrome';
import { adminSessionQuery } from '~/realm/queries/session';

/**
 * Realm layout — the signed-in console chrome for every screen behind the administrative realm.
 *
 * Pathless, so it adds no URL segment. **The guard is `beforeLoad`, and its default is closed**
 * (task 23): every route below resolves the session probe — the api judging the sealed cookie,
 * rotation included (OQ-17) — and an unauthenticated arrival is redirected to A-01 with the
 * intended destination carried in `?redirect=`, the console's UX-38. The probe is server state
 * in the router's query client, so the chrome and any later screen read the same answer.
 *
 * **What comes after the probe starts beside it** (task 277.1; §12.5.6's task-277 row (2)): the code of every screen the
 * address enters and the reads its route declares, so a cold address waits on one round trip rather than three. Nothing
 * is drawn until the guard answers, and a reader with no session has every one of those reads refused by the api. Two
 * arrivals start nothing: a hover, which warms code alone (the row's (4)), and one this console already knows is signed
 * out.
 *
 * Two properties are stated once here rather than repeated on all eighteen screens, per
 * `design_spec.md` §5.2's own preamble: compact density, and a console designed for `wide` and
 * `extra` that **adapts below them** — UX-77 as amended 24 Sep 2026 (task 170), which replaced the
 * narrow-viewport notice this layout was to carry: the chrome's navigation becomes a drawer below
 * 64rem, and each screen's filters, tables and dialogues reflow.
 *
 * The absence of any tenant-scoped context here is deliberate and load-bearing. This console
 * has no active organization: D-5 gives a Platform Administrator no standing access to any
 * organization's report data, and the only path to it is A-07's time-boxed grant. An
 * organization selector in this chrome would be that standing access, arriving as a
 * convenience.
 *
 * **The chrome is task 67.1's** (`realm/components/chrome/`), replacing task 23's interim strip. It
 * takes the account the guard resolved, so the bar's realm and the navigation's section are chosen
 * from the same answer that let the operator in. It is presentation, never the boundary:
 * `AdminRealmGuard` (task 67.3) is what refuses a route to the wrong privilege level.
 */
export const Route = createFileRoute('/_realm')({
  beforeLoad: async ({ context, location, matches, preload }) => {
    const signedOut = context.queryClient.getQueryData(adminSessionQuery.queryKey) === null;
    if (!preload && !signedOut) context.openScreen(matches);

    const account = await context.queryClient.ensureQueryData(adminSessionQuery);
    if (account === null) {
      throw redirect({ to: '/sign-in', search: { redirect: location.href } });
    }
    return { account };
  },
  component: RealmLayout,
});

function RealmLayout() {
  const { account } = Route.useRouteContext();

  return (
    <ConsoleChrome account={account}>
      <Outlet />
    </ConsoleChrome>
  );
}
