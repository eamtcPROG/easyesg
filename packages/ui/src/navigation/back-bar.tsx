import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import styles from './back-bar.module.css';
import { Anchor, type NavLinkComponent } from './nav-link';

/**
 * Back bar — §11.5's Navigation entry (task 286): `← Back` and the Breadcrumb on one bar of their own under the band.
 * It replaces the boxed arrow before a page's title (UX-140 as amended 21 Dec 2026), each screen in the task that
 * redraws it.
 *
 * **It bleeds over the page's insets**, `PageHeading`'s arrangement for its trail: the bar is the first thing in a
 * page's column, and it takes `--page-gutter` and `--page-block` back so its surface runs edge to edge and *Back*
 * starts where the band's first item does. A caller places it first and nothing else.
 *
 * **It stays in view by being sticky in the region that scrolls**, so it needs no script and is not a second scrolling
 * box. **The inset it takes back must be the page's and never the scrolling region's own**: a browser keeps a sticky
 * element inside its region's padding, so a padded region would hold the bar that far down, over the heading. Flat with a
 * hairline, as the workspace tier above it is: it is chrome, not a surface over the page (UX-86).
 *
 * **The word is short and the name is whole.** *Back* is what a reader sees; what a screen reader hears says where it
 * leads. The name starts with the visible word, so a person who speaks to their computer can say what they see (WCAG
 * 2.5.3) — the caller's to keep, both being its strings.
 *
 * **Below the compact boundary the trail is not drawn**, and neither is it offered to assistive technology: the bar's
 * width there is the way back's, and the page's own heading says where the reader is.
 *
 * **Directive-free, no text and no router**: the words and the app's link arrive as props, the trail as a node.
 *
 * States (§8.1, the applicable subset): rest · hover and focus on the way back and on each step · current · compact. No
 * loading or error: every destination is known before the page is read.
 */
export interface BackBarProps {
  /** Where *Back* leads. */
  readonly href: string;
  /** The visible word — *Back*. Localized by the caller. */
  readonly text: string;
  /** What a screen reader hears, beginning with the same word — *Back to Reports*. Localized by the caller. */
  readonly label: string;
  /** A `Breadcrumb`. Required: a page with a way back lies beneath another, so it has a trail (UX-140). */
  readonly breadcrumb: ReactNode;
  /** The app's link. A plain anchor where there is no router to inject. */
  readonly linkComponent?: NavLinkComponent;
}

export function BackBar({ href, text, label, breadcrumb, linkComponent }: BackBarProps) {
  const Link = linkComponent ?? Anchor;

  return (
    <div className={styles.bar}>
      <Link href={href} className={styles.back}>
        <ArrowLeft aria-hidden="true" className={styles.icon} />
        <span aria-hidden="true">{text}</span>
        <span className={styles.visuallyHidden}>{label}</span>
      </Link>
      <div className={styles.trail}>{breadcrumb}</div>
    </div>
  );
}
