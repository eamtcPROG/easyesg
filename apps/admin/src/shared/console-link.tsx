import type { NavLinkComponent } from '@easyesg/ui';
import { Link, defaultParseSearch } from '@tanstack/react-router';

/**
 * The console's router, in the shape `packages/ui`'s navigation takes (task 67.1).
 *
 * `ConsoleNav` and `ViewTabs` build their own anchors so they can put `aria-current` on them, and take the app's link
 * with an `href` because the package holds no router; TanStack's `Link` takes `to`, and the search apart from it. This
 * is the one place the two meet, so a click in the navigation stays a client-side transition — preloaded on intent, per
 * the router's `defaultPreload` — rather than a document load that re-proves the session.
 *
 * **Which link is current is the navigation's to say, never the router's** (task 294): its own marking counts an address
 * as current whenever the page's begins with it, so a screen's first view stayed marked beside the one that was open.
 * `exact` leaves it saying so only where the two addresses are the same one.
 *
 * **In `shared/`** since the screens' tabs became its second reader: the chrome is `realm/`'s, the tabs are every
 * screen's of several views, and it imports nothing from either.
 */
export const ConsoleLink: NavLinkComponent = ({ href, children, ...rest }) => {
  const [path, query = ''] = href.split('?');
  return (
    <Link to={path} search={defaultParseSearch(query)} activeOptions={{ exact: true }} {...rest}>
      {children}
    </Link>
  );
};
