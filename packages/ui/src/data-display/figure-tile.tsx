import { CircleAlert, MoveRight, TrendingDown, TrendingUp } from 'lucide-react';
import { useId } from 'react';
import type { ReactNode } from 'react';
import { FIGURE_TREND, type FigureTrend } from './figure-tile-vocabulary';
import type { StatusMeaning } from './status-chip-vocabulary';
import styles from './figure-tile.module.css';

/**
 * Figure tile — §11.5's *Key figure* (task 286): a figure the reader came for, with its unit, where it came from, and
 * last year's beside it.
 *
 * **Rust says a check fired, and nothing else does.** A figure that doubled is a fact, in the body colour; the change
 * takes the warning's colour only while the warning stands beneath it, so the colour is a finding and never a mood.
 *
 * **A figure that is not there yet is words, never a dash or a nought** — nought is an answer.
 *
 * **`meaning` is for a tile that counts rows of one state** (S-47): the tile takes that state's colours, the pill's, at
 * nought as at any other count.
 *
 * States (§8.1, the applicable subset): rest · empty · with a comparison · with a warning · by meaning. Loading is a
 * `Skeleton` in the tile's place, the caller's, as a table's is.
 *
 * No text and no arithmetic: the figure arrives formatted in the reader's language, and the change as the caller's
 * words, since which way counts as better is not a tile's to know.
 */
export interface FigureComparison {
  /** What it is compared with — *Last year*. */
  readonly label: ReactNode;
  /** That figure, formatted, with its unit. */
  readonly value: ReactNode;
  readonly trend: FigureTrend;
  /** The change in words — *Up 15%*. */
  readonly change: ReactNode;
}

/** A figure with its unit, or the words that stand where one is not known yet. */
type FigureContent =
  | { readonly figure: ReactNode; readonly unit?: ReactNode; readonly empty?: never }
  | { readonly empty: ReactNode; readonly figure?: never; readonly unit?: never };

export type FigureTileProps = FigureContent & {
    /**
     * The figure's own name, which makes the tile a group by it. **`null` where what stands around the tile is already a
     * group by that name** — a disclosure field, whose question names the figure (task 290): the same group inside itself
     * would be announced twice. Required, so a tile with no name is a decision (UX-110).
     */
    readonly label: ReactNode;
    /** Where the figure came from — *Worked out from your bills · factor set 2026.1*. */
    readonly origin?: ReactNode;
    readonly comparison?: FigureComparison;
    /** What a check says about the figure, in its three parts (NFR-79). */
    readonly warning?: ReactNode;
    readonly meaning?: StatusMeaning;
  };

const TRENDS: Record<FigureTrend, typeof TrendingUp> = {
  [FIGURE_TREND.UP]: TrendingUp,
  [FIGURE_TREND.DOWN]: TrendingDown,
  [FIGURE_TREND.LEVEL]: MoveRight,
};

export function FigureTile({
  label,
  figure,
  unit,
  empty,
  origin,
  comparison,
  warning,
  meaning,
}: FigureTileProps) {
  const labelId = useId();

  return (
    <div {...(label === null ? {} : { role: 'group', 'aria-labelledby': labelId })} className={styles.figure}>
      <div className={meaning === undefined ? styles.tile : `${styles.tile} ${styles[meaning]}`}>
        <div className={styles.main}>
          {label === null ? null : (
            <p id={labelId} className={styles.label}>
              {label}
            </p>
          )}
          {empty === undefined ? (
            <p className={styles.value}>
              <span className={styles.number}>{figure}</span>
              {unit === undefined ? null : <span className={styles.unit}> {unit}</span>}
            </p>
          ) : (
            <p className={styles.empty}>{empty}</p>
          )}
          {origin === undefined ? null : <p className={styles.origin}>{origin}</p>}
        </div>
        {comparison === undefined ? null : <Comparison comparison={comparison} warned={warning !== undefined} />}
      </div>
      {warning === undefined ? null : (
        <div className={styles.warning}>
          <CircleAlert aria-hidden="true" className={styles.warningIcon} />
          <div>{warning}</div>
        </div>
      )}
    </div>
  );
}

function Comparison({
  comparison: { label, value, trend, change },
  warned,
}: {
  readonly comparison: FigureComparison;
  readonly warned: boolean;
}) {
  const Trend = TRENDS[trend];
  return (
    <div className={styles.comparison}>
      <p className={styles.comparisonLabel}>{label}</p>
      <p className={styles.comparisonValue}>{value}</p>
      <p className={warned ? `${styles.change} ${styles.warned}` : styles.change}>
        <Trend aria-hidden="true" className={styles.trend} />
        {change}
      </p>
    </div>
  );
}
