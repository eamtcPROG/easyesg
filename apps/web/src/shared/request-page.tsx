import { PageHeading } from '@easyesg/ui';
import type { ReactNode } from 'react';
import styles from './request-page.module.css';

/**
 * The page that asks a company for access (task 293; `design_spec.md` S-41, S-45): the Back bar across the page, then
 * one column at Focus's wide measure — the title, what the page is for, and the card or the state in its place.
 *
 * **The column is drawn without `FocusColumn`'s `<main>`**, which the workspace layout already renders: a second would
 * be a landmark duplicated.
 *
 * **In `shared/`** because the advisor's request and the monitor's both stand in it. Directive-free and not async.
 */
export function RequestPage({
  bar,
  title,
  summary,
  children,
}: {
  /** The page's `PageBackBar`. */
  readonly bar: ReactNode;
  readonly title: ReactNode;
  readonly summary: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div className={styles.page}>
      {bar}
      <div className={styles.column}>
        <PageHeading title={title} summary={summary} />
        {children}
      </div>
    </div>
  );
}
