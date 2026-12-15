import { mintSocketTicket } from './mint-socket-ticket';
import { FrameHub } from './frame-hub';
import { PushConnection } from './push-connection';
import { wantWhileDemanded } from './want-while-demanded';

/**
 * One tab's push for one account (tasks 149, 276.4): the registry its surfaces subscribe to, and the one socket that
 * feeds it, kept together because either without the other is a frame nobody hears.
 *
 * **Made during a render and started from an effect**, so making it reaches nothing outside itself, and **started
 * once**: every frame that mounts asks, and only the first opens anything.
 */
export class TabPush {
  readonly hub = new FrameHub();
  private started = false;

  /** `apiOrigin` is fixed for a page's life — the server's setting, which a release changes and a reload reads. */
  start(apiOrigin: string): void {
    if (this.started) return;
    this.started = true;
    const connection = new PushConnection({
      apiOrigin,
      onFrame: (frame) => this.hub.publish(frame),
      deps: {
        openSocket: (address) => new WebSocket(address),
        mintTicket: () => mintSocketTicket(),
        setTimer: (run, delay) => setTimeout(run, delay),
        clearTimer: (timer) => clearTimeout(timer),
      },
    });
    wantWhileDemanded({ hub: this.hub, connection });
  }
}
