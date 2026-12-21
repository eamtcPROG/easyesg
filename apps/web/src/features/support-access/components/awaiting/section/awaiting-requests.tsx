'use client';

import type { SupportAccessRequest } from '@easyesg/contracts';
import { useRef } from 'react';
import { FLOATING_BLOCK_PROPERTY, useReservedBlock } from '@/client/reserved-block/use-reserved-block';
import { RequestCard } from '../card/request-card';
import { useRoomToFloat } from '../card/use-room-to-float';
import styles from '../../styles/support-access.module.css';

/**
 * The requests waiting for this administrator, as cards at the foot of the window's end (task 288; UX-86's one
 * exception, UX-124) — sent only to an Organization Administrator, so whoever is drawn one may answer it.
 *
 * **The first stands open and the rest folded to their bars**, and below `medium` every one does: open, a card would
 * cover half the page a phone shows. A Client Component because its height is what every scrolling region keeps a focused
 * control clear of, and only the browser knows it.
 */
export function AwaitingRequests({ requests }: { readonly requests: readonly SupportAccessRequest[] }) {
  const stack = useRef<HTMLDivElement>(null);
  const room = useRoomToFloat();
  useReservedBlock({ ref: stack, property: FLOATING_BLOCK_PROPERTY });

  return (
    <div ref={stack} className={styles.requests}>
      {requests.map((request, index) => (
        <RequestCard key={request.id} request={request} startsOpen={room && index === 0} />
      ))}
    </div>
  );
}
