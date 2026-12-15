import { FocusColumn } from '@easyesg/ui';
import type { ReactNode } from 'react';
import styles from './stand-in-screen.module.css';

/**
 * A screen inside a report when it has only an answer to draw — refused, or not read — in place of the shell that
 * otherwise brings the page's `<main>` and its `<h1>` (UX-99). **Both are here so no such state can forget one**: the
 * `(wizard)` routes have no layout that brings the landmark, and a `Callout`'s title is a paragraph, being a message
 * inside a screen with a name of its own. `title` is that name, the one the browser's tab shows.
 *
 * **For a screen that has a name.** Where what happened is the only name there is, `AddressNotice` draws it as the
 * heading. And inside `(workspace)` or `(account)`, whose layouts bring `<main>`, the screen's own heading stands above
 * the state instead.
 *
 * In `shared/` because S-07, S-09, S-10, S-11 and S-49 draw it, which are four features'.
 */
export function StandInScreen({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  return (
    <FocusColumn>
      <div className={styles.stack}>
        <h1 className={`t-heading-1 ${styles.title}`}>{title}</h1>
        {children}
      </div>
    </FocusColumn>
  );
}
