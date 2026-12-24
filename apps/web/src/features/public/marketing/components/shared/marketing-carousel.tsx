'use client';

import { Pause, Play } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { MARKETING_MESSAGES } from './marketing-messages';
import { useCarousel } from './use-carousel';
import { useSwipes } from './use-swipes';
import styles from './marketing-carousel.module.css';

/**
 * A list that is a carousel on a phone and is laid out whole on anything wider — one swipe a slide, a named dot for
 * each, and, where it plays, a control that pauses it (WCAG 2.2.2).
 *
 * **The list is the caller's**, rendered on the server and handed over as the one child; this only scrolls it. Its CSS
 * marks the slide on screen from the track's `data-at`.
 *
 * **It plays for a reader who has not asked for less motion**: the dwell is a CSS animation on the current dot, so
 * under `prefers-reduced-motion` nothing runs out, nothing moves, and the control is not drawn.
 *
 * In `shared/` because the steps and the topics are both one, and only the steps play.
 */
export function MarketingCarousel({
  name,
  choose,
  slides,
  plays = false,
  children,
}: {
  /** What the track holds, said when it takes focus. */
  readonly name: string;
  /** What the dots are for. */
  readonly choose: string;
  /** Each slide's name, in order. */
  readonly slides: readonly string[];
  readonly plays?: boolean;
  readonly children: ReactNode;
}) {
  const t = useTranslations(`${MARKETING_MESSAGES}.carousel`);
  const swipes = useSwipes();
  const { track, state, onScroll, choose: chooseSlide, dwelt, toggle } = useCarousel({ plays });
  const { at, playing } = state;

  return (
    <>
      <div
        ref={track}
        className={styles.track}
        data-at={at}
        onScroll={onScroll}
        {...(swipes ? { role: 'group', 'aria-label': name, tabIndex: 0 } : {})}
      >
        {children}
      </div>
      <div className={styles.controls} role="group" aria-label={choose} data-playing={playing ? '' : undefined}>
        {slides.map((slide, index) => (
          <button
            key={slide}
            type="button"
            className={styles.dot}
            aria-label={slide}
            aria-current={index === at || undefined}
            onClick={() => chooseSlide(index)}
          >
            <span className={styles.bar}>
              <span className={styles.fill} onAnimationEnd={dwelt} />
            </span>
          </button>
        ))}
        {plays ? (
          <button
            type="button"
            className={styles.toggle}
            aria-label={playing ? t('pause') : t('play')}
            onClick={toggle}
          >
            {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
          </button>
        ) : null}
      </div>
    </>
  );
}
