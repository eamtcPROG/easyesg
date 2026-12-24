import { DISCLOSURE_KIND, type FigureColumn } from '@easyesg/contracts';
import { formatFigure, formatShare } from '@/lib/figure-format';

/**
 * One of S-48's figures as its cell says it (task 293; FR-29 behaviour 4): rounded once, half-up, to the places the api
 * serves beside it — the ones S-07 and the exports round by — and a share as the percentage it is. `null` places keep
 * every digit.
 *
 * The totals take the same path: their sums were added up before rounding, so this is the only rounding there is.
 */
export const figureText = (input: {
  readonly value: string;
  readonly places: number | null;
  readonly kind: FigureColumn['kind'];
  readonly format: Parameters<typeof formatFigure>[0]['format'];
}): string => {
  const { value, format } = input;
  const places = input.places ?? undefined;
  return input.kind === DISCLOSURE_KIND.PERCENT
    ? formatShare({ value, places, format })
    : formatFigure({ value, places, format });
};
