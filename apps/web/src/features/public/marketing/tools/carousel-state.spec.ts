import { describe, expect, it } from 'vitest';
import {
  CAROUSEL_AT_REST,
  CAROUSEL_EVENT,
  carouselReducer,
  nearestStop,
  type CarouselEvent,
  type CarouselState,
} from './carousel-state';

const SLIDES = 4;
const seen: CarouselEvent = { type: CAROUSEL_EVENT.SEEN, inView: true };
const gone: CarouselEvent = { type: CAROUSEL_EVENT.SEEN, inView: false };
const dwelt: CarouselEvent = { type: CAROUSEL_EVENT.DWELT, slides: SLIDES };
const swiped: CarouselEvent = { type: CAROUSEL_EVENT.SWIPED };
const toggled: CarouselEvent = { type: CAROUSEL_EVENT.TOGGLED };

const after = (...events: readonly CarouselEvent[]): CarouselState => events.reduce(carouselReducer, CAROUSEL_AT_REST);

describe('a carousel that plays', () => {
  it('starts in view, and waits while it is out of it', () => {
    expect(after(seen)).toEqual({ at: 0, playing: true, taken: false });
    expect(after(seen, dwelt, gone)).toEqual({ at: 1, playing: false, taken: false });
    expect(after(seen, dwelt, gone, seen)).toEqual({ at: 1, playing: true, taken: false });
  });

  it('plays one lap, goes back to the first slide and stays there', () => {
    const lap = after(seen, dwelt, dwelt, dwelt);
    expect(lap).toEqual({ at: 3, playing: true, taken: false });
    const done = carouselReducer(lap, dwelt);
    expect(done).toEqual({ at: 0, playing: false, taken: true });
    expect([gone, seen].reduce(carouselReducer, done)).toEqual(done);
  });

  it.each([
    ['a swipe', swiped, 1],
    ['a dot', { type: CAROUSEL_EVENT.CHOSEN, at: 2 } as const, 2],
    ['pause', toggled, 1],
  ])('is stopped for good by %s', (_, event, at) => {
    const stopped = after(seen, dwelt, event);
    expect(stopped).toEqual({ at, playing: false, taken: true });
    expect([gone, seen, dwelt].reduce(carouselReducer, stopped)).toEqual(stopped);
  });

  it('starts again on play, and a swipe stops it again', () => {
    const again = after(seen, swiped, toggled);
    expect(again).toEqual({ at: 0, playing: true, taken: false });
    expect(carouselReducer(again, swiped)).toEqual({ at: 0, playing: false, taken: true });
  });

  it('follows the track without stopping', () => {
    expect(after(seen, { type: CAROUSEL_EVENT.REACHED, at: 1 })).toEqual({ at: 1, playing: true, taken: false });
  });
});

describe('nearestStop', () => {
  it.each([
    [0, 0],
    [149, 0],
    [151, 1],
    [590, 2],
    [9000, 3],
  ])('at %i is slide %i', (scrolled, slide) => {
    expect(nearestStop({ stops: [0, 300, 600, 900], scrolled })).toBe(slide);
  });
});
