/**
 * The leaf that stands beside a message (task 287; `design_spec.md` §4.6) — decoration, so its alternative text is empty
 * and nothing it shows is said only by it.
 *
 * **Files, not markup.** The 404 is rendered beneath every page of `[locale]` (`address-notice.tsx`), so a drawing
 * written into it would travel with pages that never show it; a file is asked for by the page that does.
 *
 * **Each file is its `design/mascot/` drawing cropped to the figure**, so the leaf stands on the card's edge rather than
 * above a margin of its own; the crop is the file's `viewBox` and the size below is that crop's. A new pose is copied in
 * the same way.
 *
 * In `shared/` because S-03, S-35 and the 404 draw it.
 */
export const MASCOT_POSE = {
  /** With a magnifying glass — an address that leads nowhere. */
  SEARCHING: 'searching',
  /** With a team badge — an invitation. */
  TEAM: 'team',
  /** Worried, holding a clipboard — something that cannot be done. */
  WORRIED: 'worried',
} as const;

export type MascotPose = (typeof MASCOT_POSE)[keyof typeof MASCOT_POSE];

const DRAWING = {
  [MASCOT_POSE.SEARCHING]: { src: '/mascot/leaf-search-magnifying-glass.svg', width: 280, height: 428 },
  [MASCOT_POSE.TEAM]: { src: '/mascot/leaf-team-lanyard.svg', width: 220, height: 401 },
  [MASCOT_POSE.WORRIED]: { src: '/mascot/leaf-something-went-wrong.svg', width: 265, height: 401 },
} as const satisfies Record<MascotPose, { readonly src: string; readonly width: number; readonly height: number }>;

export function Mascot({ pose, className }: { readonly pose: MascotPose; readonly className: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- an SVG, which the image optimizer has nothing to do to
  return <img alt="" className={className} {...DRAWING[pose]} />;
}
