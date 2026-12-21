'use client';

import { NOTIFICATION_CHANNEL, type NotificationChannel } from '@easyesg/contracts';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { PROFILE_MESSAGES } from '../shared/profile-messages';
import styles from '../styles/notices.module.css';

/** The grid's two columns, in the order they are drawn. */
const CHANNELS: readonly NotificationChannel[] = [NOTIFICATION_CHANNEL.IN_APP, NOTIFICATION_CHANNEL.EMAIL];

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
          {CHANNELS.map((channel) => (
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

/** One category: its name, a line saying what it sends where there is one to say, and what stands under each channel. */
export function NoticeRow({
  name,
  line,
  cell,
}: {
  readonly name: string;
  readonly line?: string;
  readonly cell: (channel: NotificationChannel) => ReactNode;
}) {
  return (
    <tr>
      <th scope="row">
        <span className={styles.name}>{name}</span>
        {line === undefined ? null : <span className={styles.line}>{line}</span>}
      </th>
      {CHANNELS.map((channel) => (
        <td key={channel} className={styles.channel}>
          {cell(channel)}
        </td>
      ))}
    </tr>
  );
}
