import { type RefObject, useEffect } from 'react';

/** What the page and the signed-in column reserve the cookie banner's height by (`globals.css`, `app-frame.module.css`). */
export const BANNER_BLOCK_PROPERTY = '--cookie-banner-block-size';

/** What every region that scrolls keeps clear for a card floating at the window's foot (task 288; UX-86). */
export const FLOATING_BLOCK_PROPERTY = '--floating-block-size';

/**
 * Publishes the height of something fixed at the foot of the viewport for as long as it is shown (tasks 223, 288), as a
 * custom property on the document — so what lies beneath can keep clear of it at any width or text size. S-31's banner
 * has the page reserve its height outright; the support request has the regions that scroll keep a focused control above
 * it (WCAG 2.2 SC 2.4.11).
 *
 * **Measured rather than assumed**: the height moves with the locale, the frame and the reader's text size, and a figure
 * written in CSS would be right for one of them.
 */
export function useReservedBlock({
  ref,
  property,
}: {
  readonly ref: RefObject<HTMLElement | null>;
  readonly property: string;
}): void {
  useEffect(() => {
    const element = ref.current;
    if (element === null) return;
    const root = document.documentElement;
    const observer = new ResizeObserver(([entry]) => {
      root.style.setProperty(property, `${Math.ceil(entry.borderBoxSize[0]?.blockSize ?? element.offsetHeight)}px`);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      root.style.removeProperty(property);
    };
  }, [ref, property]);
}
