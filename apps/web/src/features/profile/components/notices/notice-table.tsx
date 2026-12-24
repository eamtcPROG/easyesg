'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { PROFILE_MESSAGES } from '../shared/profile-messages';
import styles from '../styles/notices.module.css';
import { NOTICE_CHANNELS } from './notice-channels';

/**
 * A grid of notices by where they arrive (task 289; `design_spec.md` S-27) — a row per category, *In the app* and *By
 * email* its columns. S-27 draws it twice: over the notices a reader may switch off, and over those they may not.
 *
 * **A real table**, so a screen reader hears each cell with its row and its column, which is what the review's grid says
 * to a reader who sees it. **Not §11.5's data table**: that is an index of objects, with a sort, a page and a row's
 * actions, and this is a form's own grid.
 */
export function NoticeTable({
  caption,
  column,
  children,
}: {
  /** What the rows are, for a reader who meets the table away from its heading. */
  readonly caption: string;
  /** The first column's heading. */
  readonly column: string;
  /** `NoticeRow`s. */
  readonly children: ReactNode;
}) {
  const t = useTranslations(`${PROFILE_MESSAGES}.notifications.channel`);

  return (
    <table className={styles.table}>
      <caption className={styles.visuallyHidden}>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">{column}</th>
          {NOTICE_CHANNELS.map((channel) => (
            <th key={channel} scope="col" className={styles.channel}>
              {t(channel)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}
