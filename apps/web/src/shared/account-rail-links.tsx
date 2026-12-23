'use client';

import { ARIA_CURRENT, LockedNavEntry } from '@easyesg/ui';
import { Link } from '@/i18n/navigation';
import styles from './account-rail.module.css';

/**
 * One half of the account rail — the workspace's sections, or the account's two. Every destination is a leaf address, so
 * the current one is an exact match. A row carrying a `lockedNote` is drawn locked and is never current — the band's rule.
 *
 * **In `shared/` beside `account-rail.tsx`**, which draws both halves with it.
 */
export function AccountRailLinks({
  links,
  pathname,
}: {
  readonly links: readonly { readonly href: string; readonly label: string; readonly lockedNote?: string }[];
  readonly pathname: string;
}) {
  return (
    <ul className={styles.list}>
      {links.map((link) => (
        <li key={link.href}>
          {link.lockedNote === undefined ? (
            <Link
              className={styles.link}
              href={link.href}
              aria-current={link.href === pathname ? ARIA_CURRENT.PAGE : undefined}
            >
              {link.label}
            </Link>
          ) : (
            <LockedNavEntry label={link.label} note={link.lockedNote} className={styles.locked} />
          )}
        </li>
      ))}
    </ul>
  );
}
