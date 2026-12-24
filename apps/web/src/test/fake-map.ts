import { vi } from 'vitest';

type Listener = (event: Record<string, unknown>) => void;

/**
 * A map with the library's shape and none of its drawing (task 292): a hundredth of a degree is a pixel, north is up, and
 * the box is 600 by 220. For the parts a reader works — the pin, the zoom — whose rules are theirs and not the library's.
 */
export class FakeMap {
  static readonly WIDTH = 600;
  static readonly HEIGHT = 220;
  readonly #listeners = new Map<string, Set<Listener>>();
  #zoom = 12;
  /** The place at the box's top left. */
  west = 26;
  north = 48;

  on(name: string, listener: Listener) {
    this.#listeners.set(name, (this.#listeners.get(name) ?? new Set()).add(listener));
    return { unsubscribe: () => this.off(name, listener) };
  }
  off(name: string, listener: Listener) {
    this.#listeners.get(name)?.delete(listener);
    return this;
  }
  fire(name: string, event: Record<string, unknown> = {}) {
    for (const listener of [...(this.#listeners.get(name) ?? [])]) listener(event);
  }
  project([lng, lat]: [number, number]) {
    return { x: Math.round((lng - this.west) * 10_000) / 100, y: Math.round((this.north - lat) * 10_000) / 100 };
  }
  unproject([x, y]: [number, number]) {
    return { lng: this.west + x / 100, lat: this.north - y / 100 };
  }
  /** The library makes its canvas a tab stop, whatever is asked of the keyboard. */
  readonly canvas = { tabIndex: 0 };
  getCanvas() {
    return this.canvas;
  }
  getContainer() {
    return { clientWidth: FakeMap.WIDTH, clientHeight: FakeMap.HEIGHT };
  }
  getCenter() {
    return this.unproject([FakeMap.WIDTH / 2, FakeMap.HEIGHT / 2]);
  }
  getZoom() {
    return this.#zoom;
  }
  getMinZoom() {
    return 4;
  }
  getMaxZoom() {
    return 18;
  }
  /** Moves the view by pixels, as the library does: the place at the left edge follows. */
  readonly panBy = vi.fn(([x, y]: [number, number]) => {
    this.west += x / 100;
    this.north -= y / 100;
    this.fire('move');
  });
  readonly easeTo = vi.fn(({ zoom }: { readonly zoom: number; readonly around?: unknown }) => {
    this.#zoom = zoom;
    this.fire('zoom');
    this.fire('move');
  });
  readonly jumpTo = vi.fn();
  readonly setStyle = vi.fn();
  readonly remove = vi.fn();
}
