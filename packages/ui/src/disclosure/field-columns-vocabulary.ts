/**
 * What the parts `FieldColumns` sets side by side are of (task 292) — a figure's, or an address's. A directive-free
 * module of its own, as every vocabulary here is.
 */
export const COLUMNS_OF = {
  /** Figures of one question, each a number and its unit: as many to a line as have room. */
  FIGURE: 'figure',
  /**
   * An address: the street on a line of its own, then the parts that say where it is — wider than a figure's, since each
   * holds words.
   */
  ADDRESS: 'address',
} as const;

export type ColumnsOf = (typeof COLUMNS_OF)[keyof typeof COLUMNS_OF];
