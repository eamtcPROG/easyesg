import { Badge } from '../primitives/badge';
import type { BadgeTone } from '../primitives/badge-vocabulary';
import { Anchor, type NavLinkComponent } from './nav-link';
import { ARIA_CURRENT } from './nav-link-vocabulary';
import styles from './view-tabs.module.css';

/**
 * View tabs — a screen's views as tabs, each an address (task 289; `design_spec.md` UX-4, §11.5) — a rule under the row and the current
 * view's word standing on its own green one.
 *
 * **Links in a named navigation, not an ARIA `tablist`**: a tab here is a page of its own that a reload, a bookmark and
 * *Back* all land on, which is what a link promises; a `tablist` promises that nothing is loaded and takes the arrow
 * keys for itself.
 *
 * **On a narrow screen the row scrolls** rather than wrapping: two rows of tabs read as two sets of them.
 *
 * **Directive-free and not async**: which view is current is the caller's to say, and S-16's says it from the address
 * in the browser where S-26's says it from the query on the server.
 *
 * **The tenant's own until task 294**, when the console's screens of several views became its second reader (UX-89). It
 * takes the app's link as the other navigation parts do.
 *
 * States (§8.1, the applicable subset): rest · hover · focus · **current**, a rule and a weight besides its colour.
 */
export interface ViewTab<TKey extends string> {
  readonly key: TKey;
  readonly href: string;
  readonly name: string;
  /** How many of something wait in that view; left out where none does. `label` is read in the digit's place. */
  readonly badge?: { readonly tone: BadgeTone; readonly count: number; readonly label: string };
}

export function ViewTabs<TKey extends string>({
  label,
  tabs,
  current,
  linkComponent,
}: {
  /** What the row is a choice of, for assistive technology: the page's title and the words of each tab say the rest. */
  readonly label: string;
  readonly tabs: readonly ViewTab<TKey>[];
  /** The view the reader is on, or `null` where the address is none of them. */
  readonly current: TKey | null;
  /** The app's own link; a plain anchor where there is no router to inject. */
  readonly linkComponent?: NavLinkComponent;
}) {
  const Link = linkComponent ?? Anchor;

  return (
    <nav aria-label={label} className={styles.tabs}>
      <ul className={styles.list}>
        {tabs.map((tab) => (
          <li key={tab.key} className={styles.item}>
            <Link
              href={tab.href}
              className={styles.tab}
              aria-current={tab.key === current ? ARIA_CURRENT.PAGE : undefined}
            >
              {tab.name}
              {tab.badge ? <Badge {...tab.badge} /> : null}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
