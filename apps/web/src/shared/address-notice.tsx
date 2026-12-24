import type { ReactNode } from 'react';
import styles from './address-notice.module.css';

/**
 * A screen whose only name is what happened, drawn inside chrome the reader already has (task 103): *not yet available* —
 * the route is real and its screen has not shipped — and S-33 for an article that could not be read.
 *
 * `design_spec.md` §4.5 records why *not yet available* is a pattern rather than an `S-nn` row: UX-7 governs destinations
 * serving a use case, and it is the answer when no destination applies, so there is nothing to trace to. **Its pair,
 * *not found*, was this anatomy until task 287** and is `address-not-found.tsx` still: two states rather than one with a
 * flag, because the reader's next step differs — a wrong address is corrected by going somewhere real, a deferred one by
 * waiting. S-35 was drawn with it too, and is `DeadEnd` since.
 *
 * **It renders no landmark**, and that is what lets it sit in either chrome. `(workspace)`'s layout already emits
 * `<main>` — task 30.1 put it there so the global tier had something to skip to — while `(public)` emits none, so a public
 * caller wraps this in `FocusColumn`.
 *
 * §8.2's three parts are the heading, the body and the link — not a `Callout`. The vehicle in §11.5 is for a message
 * *inside* a screen that has its own title; borrowing it here would leave the page with no `h1` at all.
 *
 * **The way back is a slot since task 74.4.** Here the session is asked on the server (`ReturnLink`). *Not found* asks it
 * in the browser (`ProbedReturnLink`): `[locale]/not-found.tsx` is handed to its layout as an element, which a Server
 * Component renders eagerly on every page beneath it, so a cookie read there made every page under `[locale]` dynamic and
 * the marketing home could not be prerendered (`architecture.md` §12.5.6's task-74 row (4)).
 *
 * **In `shared/` because more than one feature's address can be in such a state**: `not-yet-available.tsx` beside it
 * draws it, and so does S-33's unreadable article.
 */
export function AddressNotice({
  title,
  body,
  action,
}: {
  readonly title: string;
  readonly body: string;
  /** The way back — `ReturnLink` or `ProbedReturnLink`. */
  readonly action: ReactNode;
}) {
  return (
    <div className={styles.stack}>
      <h1 className="t-heading-1">{title}</h1>
      <p className={`t-body ${styles.body}`}>{body}</p>
      {action}
    </div>
  );
}
