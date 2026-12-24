import type { ReactNode, Ref } from 'react';
import { ARIA_CURRENT } from '../navigation/nav-link-vocabulary';
import { Badge } from '../primitives/badge';
import { BADGE_TONE } from '../primitives/badge-vocabulary';
import styles from './document-shell.module.css';

/** One page a document forces — its anchor in the document, what it is called, and what stands before and after it. */
export interface DocumentPage {
  /** The page's anchor in the document. */
  readonly id: string;
  readonly label: string;
  /** A module's reference, shown before its name and left out of the link's name. */
  readonly reference?: string;
  /** What stands before a page that has no reference — an icon, hidden from assistive technology here. */
  readonly icon?: ReactNode;
  /** How many things the page holds that want reading, drawn after its name — and the link's whole name, them in words. */
  readonly count?: { readonly number: number; readonly name: string };
}

/** Pages that stand together — a module's under its name, or a few under none. */
export interface DocumentPageGroup {
  /** What tells the group from the others in this list; its caption's id is made from it. */
  readonly id: string;
  /** *Basic Module* — drawn over the group and its list's accessible name. Left out, the group is a plain list. */
  readonly caption?: string;
  /** Whether a rule sets the group apart from the one before it. */
  readonly apart?: boolean;
  readonly pages: readonly DocumentPage[];
}

/**
 * The pages a document forces, each a link that opens it in the frame (§4.6; task 43.2) — *paginate*, on a document
 * whose pages are the ones it forces (`architecture.md` §12.5.6's task-43 row (2)). **Plain anchors with a `target`**,
 * not the router's links: the frame is what navigates, to an anchor of the document already loaded in it, and the
 * screen around it stays where it is.
 *
 * **In groups, with the page on screen marked** (task 291): a report of twenty modules is a list to find a place in, so
 * its modules stand under their module's name and the page the frame shows carries `aria-current="location"`. Which page
 * that is, is the caller's to know — a frame's scroll is read where the frame is — so this stays presentational and
 * needs no directive of its own.
 *
 * Below `wide` the list is one strip that scrolls sideways, and a group's caption is kept for assistive technology
 * alone: in a strip it would read as one more page.
 *
 * States (§8.1, the applicable subset): rest, hover, focus, current; a page with a count and a page without.
 */
export function DocumentPages(props: {
  /** The list's name — what the navigation is announced as. */
  readonly label: string;
  /** The document's address, which each page's anchor is appended to. */
  readonly document: string;
  /** The frame's name, which each link opens its page in. */
  readonly frame: string;
  readonly groups: readonly DocumentPageGroup[];
  /** The page the frame shows, by its id. */
  readonly current?: string;
  /** The list itself, for a caller that keeps the marked page in the list's view. */
  readonly ref?: Ref<HTMLElement>;
  /** Told which page a reader opened, as the frame turns to it. */
  readonly onOpen?: (id: string) => void;
}) {
  const { label, document, frame, groups, current, onOpen, ref } = props;
  return (
    <nav ref={ref} aria-label={label} className={styles.pages}>
      {groups.map((group) => {
        const captionId = `document-pages-${group.id}`;
        return (
          <div key={group.id} className={styles.pageGroup} data-apart={group.apart === true ? '' : undefined}>
            {group.caption === undefined ? null : (
              <p id={captionId} className={styles.groupCaption}>
                {group.caption}
              </p>
            )}
            <ol className={styles.pageList} aria-labelledby={group.caption === undefined ? undefined : captionId}>
              {group.pages.map((page) => (
                <li key={page.id}>
                  <a
                    className={styles.page}
                    href={`${document}#${page.id}`}
                    target={frame}
                    aria-label={page.count?.name}
                    aria-current={page.id === current ? ARIA_CURRENT.LOCATION : undefined}
                    onClick={onOpen === undefined ? undefined : () => onOpen(page.id)}
                  >
                    {page.reference === undefined && page.icon === undefined ? null : (
                      <span className={styles.reference} aria-hidden="true">
                        {page.reference ?? page.icon}
                      </span>
                    )}
                    <span className={styles.pageName}>{page.label}</span>
                    {page.count === undefined ? null : <Badge tone={BADGE_TONE.ATTENTION} count={page.count.number} />}
                  </a>
                </li>
              ))}
            </ol>
          </div>
        );
      })}
    </nav>
  );
}
