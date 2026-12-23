'use client';

import type { NotificationChannel } from '@easyesg/contracts';
import type { ReactNode } from 'react';
import styles from '../styles/notices.module.css';
import { NOTICE_CHANNELS } from './notice-channels';

/**
 * One category of a `NoticeTable`: its name, a line saying what it sends where there is one to say, and what stands under
 * each channel — a switch where the reader may choose, a mark where they may not, which is the caller's to give.
 */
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
      {NOTICE_CHANNELS.map((channel) => (
        <td key={channel} className={styles.channel}>
          {cell(channel)}
        </td>
      ))}
    </tr>
  );
}
