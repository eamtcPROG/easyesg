import type { SharedFigure } from '@api/modules/core/monitor/models/shared-copy.model';

/**
 * A numeric figure as both sides of the copy read it (task 249) — the client's value table and the monitor's figure
 * table, each selecting `value_numeric::text AS value`, so equal values are equal strings and the night compares them
 * as the database wrote them.
 */
export interface SharedFigureRow {
  element_key: string;
  dimension_key: string;
  ordinal: number;
  value: string;
  unit_code: string | null;
}

export const toSharedFigure = (row: SharedFigureRow): SharedFigure => ({
  elementKey: row.element_key,
  dimensionKey: row.dimension_key,
  ordinal: row.ordinal,
  value: row.value,
  unitCode: row.unit_code,
});
