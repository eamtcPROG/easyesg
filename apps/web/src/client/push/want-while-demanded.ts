import { tabIsVisible } from '@/client/polling/tab-visibility';
import type { FrameHub } from './frame-hub';
import type { PushConnection } from './push-connection';

/**
 * How long a socket outlives the last surface that subscribed (task 276.4; `architecture.md` §12.5.6's task-276 row
 * (9)). A crossing between `(app)` and `(help)` unmounts one band before the other's has streamed in, and closing in
 * between would cost a ticket, a handshake and a place under the account's ten connections for a moment's absence.
 */
export const DEMAND_GRACE = 5_000;

/**
 * When the tab's socket is wanted (tasks 149, 276.4): while a surface subscribes **and** the tab is on screen. A tab
 * hidden closes it at once — it holds no place under the account's ten, and no frame asks for a refetch OQ-36 has
 * stopped; the last surface leaving closes it `DEMAND_GRACE` later. Shown again, it is wanted again, which is also what
 * releases a connection parked after a `4001` (`reconnect-policy.ts`).
 *
 * **It lasts as long as the page**, as the hub and the connection it joins do, so there is nothing to undo.
 */
export const wantWhileDemanded = (input: {
  readonly hub: FrameHub;
  readonly connection: Pick<PushConnection, 'want'>;
}): void => {
  let leaving: ReturnType<typeof setTimeout> | null = null;

  const sync = () => {
    if (leaving !== null) clearTimeout(leaving);
    leaving = null;
    if (!tabIsVisible()) input.connection.want(false);
    else if (input.hub.demanded) input.connection.want(true);
    else leaving = setTimeout(() => input.connection.want(false), DEMAND_GRACE);
  };

  input.hub.onDemand(sync);
  document.addEventListener('visibilitychange', sync);
  if (input.hub.demanded) sync();
};
