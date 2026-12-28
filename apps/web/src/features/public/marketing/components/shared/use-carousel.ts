import { useCallback, useEffect, useReducer, useRef, type RefObject } from 'react';
import {
  CAROUSEL_AT_REST,
  CAROUSEL_EVENT,
  carouselReducer,
  nearestStop,
  type CarouselEvent,
  type CarouselState,
} from '../../tools/carousel-state';

/** How much of the track must be on screen before it plays. */
const IN_VIEW = 0.6;

/** Scrolling has stopped once nothing has moved for this long: longer than a frame, shorter than a reader notices. */
const SETTLED_MS = 180;

/** Where the track is scrolled to for each slide: its distance from the first, no further than the track can go. */
const stopsOf = (track: HTMLElement): readonly number[] => {
  const slides = [...(track.firstElementChild?.children ?? [])].filter((slide) => slide instanceof HTMLElement);
  const furthest = track.scrollWidth - track.clientWidth;
  return slides.map((slide) => Math.min(slide.offsetLeft - slides[0].offsetLeft, furthest));
};

/**
 * A carousel's track, driven: the browser scrolls and snaps, `carousel-state.ts` decides, and this reads the one and
 * moves the other.
 *
 * **A scroll is the reader's unless this asked for it.** `goal` is the slide a dot or the dwell sent the track to; with
 * none, any scrolling is a swipe. A swipe made during a glide is told apart when the scrolling settles, by where it
 * settled.
 *
 * In `shared/` with the carousel, which both the steps and the topics are.
 */
export function useCarousel({ plays }: { readonly plays: boolean }): {
  readonly track: RefObject<HTMLDivElement | null>;
  readonly state: CarouselState;
  readonly onScroll: () => void;
  readonly choose: (at: number) => void;
  readonly dwelt: () => void;
  readonly toggle: () => void;
} {
  const [state, dispatch] = useReducer(carouselReducer, CAROUSEL_AT_REST);
  const track = useRef<HTMLDivElement>(null);
  const goal = useRef<number | null>(null);
  const settling = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const element = track.current;
    if (!plays || element === null || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => dispatch({ type: CAROUSEL_EVENT.SEEN, inView: entries.at(-1)?.isIntersecting ?? false }),
      { threshold: IN_VIEW },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [plays]);

  useEffect(() => () => clearTimeout(settling.current), []);

  const onScroll = useCallback(() => {
    const element = track.current;
    if (element === null) return;
    const reached = (): number => nearestStop({ stops: stopsOf(element), scrolled: element.scrollLeft });

    if (goal.current === null) {
      dispatch({ type: CAROUSEL_EVENT.SWIPED });
      dispatch({ type: CAROUSEL_EVENT.REACHED, at: reached() });
    }
    clearTimeout(settling.current);
    settling.current = setTimeout(() => {
      const at = reached();
      if (goal.current !== null && goal.current !== at) dispatch({ type: CAROUSEL_EVENT.SWIPED });
      goal.current = null;
      dispatch({ type: CAROUSEL_EVENT.REACHED, at });
    }, SETTLED_MS);
  }, []);

  /** Lets the event decide the slide, and sends the track to it. */
  const moveBy = (event: CarouselEvent): void => {
    const { at } = carouselReducer(state, event);
    dispatch(event);
    const element = track.current;
    if (element === null) return;
    goal.current = at;
    element.scrollTo({ left: stopsOf(element)[at] });
  };

  return {
    track,
    state,
    onScroll,
    choose: (at) => moveBy({ type: CAROUSEL_EVENT.CHOSEN, at }),
    dwelt: () => moveBy({ type: CAROUSEL_EVENT.DWELT, slides: track.current?.firstElementChild?.children.length ?? 0 }),
    toggle: () => dispatch({ type: CAROUSEL_EVENT.TOGGLED }),
  };
}
