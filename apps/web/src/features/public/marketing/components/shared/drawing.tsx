import type { MarketingDrawing } from './marketing-drawings';

/**
 * One of the home's wordless drawings. Decoration: the words beside it say what it shows, so its alternative text is
 * empty.
 *
 * In `shared/` because five bands draw one. Below the first screen it is asked for as it comes near (`lazy`).
 */
export function Drawing({
  drawing,
  className,
  lazy = true,
}: {
  readonly drawing: MarketingDrawing;
  readonly className: string;
  readonly lazy?: boolean;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- an SVG, which the image optimizer has nothing to do to
    <img alt="" className={className} loading={lazy ? 'lazy' : undefined} {...drawing} />
  );
}
