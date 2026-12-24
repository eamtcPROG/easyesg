/**
 * Where a page has to begin to be the one in view: the upper third of the frame, as a share of its height. A page whose
 * heading has only just come up from the bottom edge is not yet the page being read.
 */
export const READING_LINE = 0.3;

/** A page's top may land a fraction of a pixel above the frame's when it is opened by its anchor. */
const LANDING_SLACK = -1;

/**
 * Which page the list marks as the document moves (task 291): **the page crossing the reading line, except where a page
 * was just opened from the list and is still where it landed.** Two landings would otherwise mark its neighbour — a page
 * shorter than the line is high, with the next one already across it, and one near the end of the document, which cannot
 * be scrolled up to the line at all.
 */
export function pageInView(input: {
  /** The page now across the reading line. */
  readonly crossing: string;
  /** The page last opened from the list, and how far its top stands below the frame's. */
  readonly opened: { readonly id: string; readonly top: number } | null;
  readonly frameHeight: number;
  /** Whether the document is scrolled as far as it goes. */
  readonly atEnd: boolean;
}): string {
  const { crossing, opened, frameHeight, atEnd } = input;
  if (opened === null || opened.top < LANDING_SLACK) return crossing;
  const landed = atEnd ? opened.top < frameHeight : opened.top < frameHeight * READING_LINE;
  return landed ? opened.id : crossing;
}
