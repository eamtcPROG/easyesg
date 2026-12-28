/**
 * How a carousel stands on a phone — the slide it is on, whether it plays, and whether the reader has taken it over —
 * and what each thing that happens to it does.
 *
 * **It plays one lap.** It starts when it comes into view, moves on when a slide's dwell runs out, and after the last
 * slide goes back to the first and stops. A swipe, a dot or *Pause* takes it over, and it does not start again on its
 * own; *Play* gives it back, for another lap (WCAG 2.2.2).
 */
export interface CarouselState {
  readonly at: number;
  readonly playing: boolean;
  /** The reader took it over, or its lap is done: coming into view no longer starts it. */
  readonly taken: boolean;
}

export const CAROUSEL_AT_REST: CarouselState = { at: 0, playing: false, taken: false };

export const CAROUSEL_EVENT = {
  /** It came into view, or left it. */
  SEEN: 'seen',
  /** The slide on screen was shown for its whole dwell. */
  DWELT: 'dwelt',
  /** The reader moved it by hand. */
  SWIPED: 'swiped',
  /** Scrolling reached a slide, whoever moved it. */
  REACHED: 'reached',
  /** The reader chose a slide by its dot. */
  CHOSEN: 'chosen',
  /** The reader pressed play, or pause. */
  TOGGLED: 'toggled',
} as const;

export type CarouselEvent =
  | { readonly type: typeof CAROUSEL_EVENT.SEEN; readonly inView: boolean }
  | { readonly type: typeof CAROUSEL_EVENT.DWELT; readonly slides: number }
  | { readonly type: typeof CAROUSEL_EVENT.SWIPED }
  | { readonly type: typeof CAROUSEL_EVENT.REACHED; readonly at: number }
  | { readonly type: typeof CAROUSEL_EVENT.CHOSEN; readonly at: number }
  | { readonly type: typeof CAROUSEL_EVENT.TOGGLED };

export function carouselReducer(state: CarouselState, event: CarouselEvent): CarouselState {
  switch (event.type) {
    case CAROUSEL_EVENT.SEEN:
      return state.taken || state.playing === event.inView ? state : { ...state, playing: event.inView };
    case CAROUSEL_EVENT.DWELT: {
      if (!state.playing) return state;
      const next = state.at + 1;
      return next < event.slides ? { ...state, at: next } : { at: 0, playing: false, taken: true };
    }
    case CAROUSEL_EVENT.SWIPED:
      return state.taken ? state : { ...state, playing: false, taken: true };
    case CAROUSEL_EVENT.REACHED:
      return state.at === event.at ? state : { ...state, at: event.at };
    case CAROUSEL_EVENT.CHOSEN:
      return { at: event.at, playing: false, taken: true };
    case CAROUSEL_EVENT.TOGGLED:
      return { ...state, playing: !state.playing, taken: state.playing };
  }
}

/** The slide whose stop is nearest to where the track is scrolled to. */
export function nearestStop({ stops, scrolled }: { readonly stops: readonly number[]; readonly scrolled: number }): number {
  return stops.reduce(
    (nearest, stop, index) => (Math.abs(stop - scrolled) < Math.abs(stops[nearest] - scrolled) ? index : nearest),
    0,
  );
}
