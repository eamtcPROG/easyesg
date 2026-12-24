import { Injectable } from '@nestjs/common';
import {
  DISCLOSURE_ORIGIN,
  DISCLOSURE_STATE,
  EMPTY_DISCLOSURE_STATE,
  answeredState,
  type DisclosureOrigin,
} from '@api/modules/core/disclosure/models/disclosure-value.model';
import type { DisclosureValueStore } from '@api/modules/core/disclosure/interfaces/disclosure-value-store.interface';
import {
  ComputedFigureNotWritableError,
  ReportNotEditableError,
} from '@api/modules/core/disclosure/errors/report.errors';
import type {
  DisclosureState,
  DisclosureValue,
  DisclosureValueKey,
  DisclosureValueWrite,
  StoredAnswer,
} from '@api/modules/core/disclosure/models/disclosure-value.model';
import { returnedRows } from '../returned-rows';
import { reportWriteRefusal } from './report-write-refusal';
import { sharedRead } from '../shared-reads';
import { TenantRepository } from '../tenant-repository';
import {
  overridingPerson,
  overridingPersonColumns,
  overridingPersonJoin,
  type OverridingPersonRow,
} from './overriding-person';

interface DisclosureValueRow extends OverridingPersonRow {
  id: string;
  report_id: string;
  element_key: string;
  dimension_key: string;
  ordinal: number;
  value_numeric: string | null;
  value_text: string | null;
  value_boolean: boolean | null;
  // `::text`, for the reason `reporting-period-store.repository.ts` states at length: the driver
  // maps `date` to a JavaScript `Date`, so `2028-06-30` read in a zone behind UTC comes back as the
  // 29th. It is the same failure NFR-34 exists for, reintroduced at the boundary meant to uphold it
  // — and it applies here even though `value_date` is deliberately NOT a legal date (task 34.1's
  // exemption in the schema invariants), because a date read back a day early is wrong regardless
  // of whether a timezone determines which day it legally is.
  value_date: string | null;
  unit_code: string | null;
  state: DisclosureState;
  not_available_reason: string | null;
  carried_forward: boolean;
  origin: DisclosureOrigin;
  explanation: string | null;
  created_at: Date;
  updated_at: Date;
}

/** What `answersOf` reads of a row — the columns `StoredAnswer` names, its time already in milliseconds. */
type StoredAnswerRow = Pick<
  DisclosureValueRow,
  'report_id' | 'element_key' | 'dimension_key' | 'value_numeric' | 'value_text' | 'value_boolean' | 'value_date' | 'state'
> & { updated_at: number };

/**
 * Every reading statement of a whole value selects from the row aliased `figure` joined to the person who overrode it (task 39.4), so
 * a value read back from a write names that person as a read does — the writes select from their own `RETURNING`.
 */
const VALUE_COLUMNS = `figure.id, figure.report_id, figure.element_key, figure.dimension_key, figure.ordinal,
        figure.value_numeric, figure.value_text, figure.value_boolean, figure.value_date::text AS value_date,
        figure.unit_code, figure.state, figure.not_available_reason, figure.carried_forward, figure.origin,
        figure.explanation, figure.created_at, figure.updated_at, ${overridingPersonColumns('overridden_by')}`;

const valuesOf = (source: string): string => `${source} figure ${overridingPersonJoin('overridden_by')}`;
const STORED_VALUES = valuesOf('core.report_disclosure_value');

const toValue = (row: DisclosureValueRow): DisclosureValue => ({
  id: row.id,
  reportId: row.report_id,
  elementKey: row.element_key,
  dimensionKey: row.dimension_key,
  ordinal: row.ordinal,
  valueNumeric: row.value_numeric,
  valueText: row.value_text,
  valueBoolean: row.value_boolean,
  valueDate: row.value_date,
  unitCode: row.unit_code,
  state: row.state,
  notAvailableReason: row.not_available_reason,
  carriedForward: row.carried_forward,
  origin: row.origin,
  explanation: row.explanation,
  overriddenBy: overridingPerson(row),
  createdAt: row.created_at.getTime(),
  updatedAt: row.updated_at.getTime(),
});

const translate = (error: unknown): never => {
  const refused = reportWriteRefusal(error);
  if (refused !== null) throw refused;
  throw error;
};

/**
 * `DisclosureValueStore` over `core.report_disclosure_value` (task 34.1).
 *
 * **No `organization_id` appears in any signature here, and none is passed in any statement.** RLS
 * on the bound transaction is the whole of the tenancy (DR-5, AD-2), and the one place the column is
 * written it is taken **from the report** rather than from the caller — the same argument
 * `ReportStoreRepository.create` makes about the pin. A caller who could supply the tenant is a
 * caller who could supply the wrong one, and RLS would then faithfully enforce the wrong answer.
 */
@Injectable()
export class DisclosureValueStoreRepository
  extends TenantRepository<never>
  implements DisclosureValueStore
{
  protected readonly entity = 'core.report_disclosure_value' as never;

  async forReport(query: { reportId: string }): Promise<DisclosureValue[]> {
    // Read once per report inside a read-only route's shared scope (task 244) — several parts of S-07's step ask for it.
    // Each caller gets its own array, so none can reorder another's.
    const values = await sharedRead(`values:${query.reportId}`, async () => {
      // Ordered by the natural key rather than by insertion: a module's fields must render in a
      // stable order across reloads, and `ordinal` is what makes a repeating group's rows a sequence
      // rather than a set.
      const rows = await this.manager.query<DisclosureValueRow[]>(
        `SELECT ${VALUE_COLUMNS}
           FROM ${STORED_VALUES}
          WHERE figure.report_id = $1
          ORDER BY figure.element_key, figure.dimension_key, figure.ordinal`,
        [query.reportId],
      );
      return rows.map(toValue);
    });
    return [...values];
  }

  async answersOf(query: { reportIds: readonly string[] }): Promise<StoredAnswer[]> {
    if (query.reportIds.length === 0) return [];
    // Neither joined nor ordered: no person is named, and the caller groups by report and element. The time is read as
    // the milliseconds a `Date` would keep, because parsing two timestamps a row was the statement's whole cost.
    const rows = await this.manager.query<StoredAnswerRow[]>(
      `SELECT report_id, element_key, dimension_key, value_numeric, value_text, value_boolean,
              value_date::text AS value_date, state,
              floor(extract(epoch FROM updated_at) * 1000)::float8 AS updated_at
         FROM core.report_disclosure_value
        WHERE report_id = ANY($1::uuid[])`,
      [query.reportIds],
    );
    return rows.map((row) => ({
      reportId: row.report_id,
      elementKey: row.element_key,
      dimensionKey: row.dimension_key,
      valueNumeric: row.value_numeric,
      valueText: row.value_text,
      valueBoolean: row.value_boolean,
      valueDate: row.value_date,
      state: row.state,
      updatedAt: row.updated_at,
    }));
  }

  async find(key: DisclosureValueKey): Promise<DisclosureValue | null> {
    const rows = await this.manager.query<DisclosureValueRow[]>(
      `SELECT ${VALUE_COLUMNS}
         FROM ${STORED_VALUES}
        WHERE figure.report_id = $1 AND figure.element_key = $2 AND figure.dimension_key = $3 AND figure.ordinal = $4`,
      [key.reportId, key.elementKey, key.dimensionKey, key.ordinal],
    );
    return rows.length === 0 ? null : toValue(rows[0]);
  }

  /**
   * **`INSERT ... SELECT` from the report, then `ON CONFLICT` on the natural key.**
   *
   * The `SELECT` carries three things at once, and each would otherwise be a separate round trip
   * the caller could get wrong: `organization_id` comes from the report rather than from the
   * caller; a report belonging to another tenant is hidden by RLS, so the insert writes nothing and
   * the method answers `null`, which is the same answer an unknown id gets; and the report's
   * existence is checked without a read that could go stale before the write.
   *
   * The conflict target is the schema's own `UNIQUE`, which is the database's definition of "the
   * same field" — restating the four columns as an application-side identity check is how the two
   * come to disagree about whether `dimension_key = ''` is the same field as `dimension_key = NULL`.
   *
   * The `DO UPDATE SET` list is exactly the columns `esg_app` holds `UPDATE` on. That is not a
   * coincidence to preserve by care: the six identity columns are ungranted, so a statement that
   * tried to move one would be refused by PostgreSQL rather than by review.
   */
  async write(value: DisclosureValueWrite): Promise<DisclosureValue> {
    const { key, contents } = value;
    try {
      const rows = returnedRows<{ id: string }>(
        await this.manager.query(
          `INSERT INTO core.report_disclosure_value (
               organization_id, report_id, element_key, dimension_key, ordinal,
               value_numeric, value_text, value_boolean, value_date,
               unit_code, state, not_available_reason, carried_forward)
           SELECT r.organization_id, r.id, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12
             FROM core.report r
            WHERE r.id = $1
      ON CONFLICT (report_id, element_key, dimension_key, ordinal) DO UPDATE
              SET value_numeric        = EXCLUDED.value_numeric,
                  value_text           = EXCLUDED.value_text,
                  value_boolean        = EXCLUDED.value_boolean,
                  value_date           = EXCLUDED.value_date,
                  unit_code            = EXCLUDED.unit_code,
                  state                = EXCLUDED.state,
                  not_available_reason = EXCLUDED.not_available_reason,
                  carried_forward      = EXCLUDED.carried_forward,
                  origin               = 'reported',
                  explanation          = NULL,
                  updated_at           = now()
            -- A figure the calculator computed or a reporter overrode is not typed over here (task 38.4): it is
            -- replaced through the calculator's override, with a reason. A computed figure a run cleared is an
            -- empty field again, and typing into it makes it the reporter's.
            WHERE report_disclosure_value.origin = 'reported'
               OR (report_disclosure_value.origin = 'calculated' AND report_disclosure_value.value_numeric IS NULL)
        RETURNING id`,
          [
            key.reportId,
            key.elementKey,
            key.dimensionKey,
            key.ordinal,
            contents.valueNumeric,
            contents.valueText,
            contents.valueBoolean,
            contents.valueDate,
            contents.unitCode,
            contents.state,
            contents.notAvailableReason,
            contents.carriedForward,
          ],
        ),
      );
      if (rows[0] === undefined) {
        // The guard above refused it, or the report is not the tenant's: the row that stands says which.
        const standing = await this.find(key);
        if (standing !== null && standing.origin !== DISCLOSURE_ORIGIN.REPORTED) throw new ComputedFigureNotWritableError();
        throw new ReportNotEditableError();
      }
      const written = await this.find(key);
      if (written === null) throw new ReportNotEditableError();
      return written;
    } catch (error) {
      return translate(error);
    }
  }

  /**
   * `write`'s statement over a whole flush (task 244): the rows come from `unnest` over one array per column, joined to
   * the report exactly as `write`'s single row is, with the same conflict target, the same `SET` list and the same
   * guard — so one value's semantics are `write`'s, and a flush is one statement rather than an insert and a read per
   * value. The stored rows are then read once, for their overriding person, and a key the guard declined is told from
   * a report that is not the tenant's by the row that stands, as `write` tells them.
   */
  async writeMany(values: readonly DisclosureValueWrite[]): Promise<{
    readonly stored: readonly DisclosureValue[];
    readonly computed: readonly DisclosureValueKey[];
  }> {
    // One write per key, its last: `ON CONFLICT DO UPDATE` refuses to touch a row twice in a statement, and writing a
    // key twice in turn would leave its second contents.
    const byKey = new Map(values.map((value) => [naturalKey(value.key), value]));
    const writes = [...byKey.values()];
    if (writes.length === 0) return { stored: [], computed: [] };
    const reportId = writes[0].key.reportId;
    if (writes.some((value) => value.key.reportId !== reportId)) {
      throw new Error('writeMany: every value of a flush is one report’s');
    }
    const column = <T>(read: (value: DisclosureValueWrite) => T): T[] => writes.map(read);
    try {
      const written = returnedRows<{ element_key: string; dimension_key: string; ordinal: number }>(
        await this.manager.query(
          `INSERT INTO core.report_disclosure_value (
               organization_id, report_id, element_key, dimension_key, ordinal,
               value_numeric, value_text, value_boolean, value_date,
               unit_code, state, not_available_reason, carried_forward)
           SELECT r.organization_id, r.id, v.element_key, v.dimension_key, v.ordinal,
                  v.value_numeric, v.value_text, v.value_boolean, v.value_date,
                  v.unit_code, v.state, v.not_available_reason, v.carried_forward
             FROM core.report r
            CROSS JOIN unnest($2::text[], $3::text[], $4::int[], $5::numeric[], $6::text[], $7::boolean[], $8::date[],
                              $9::text[], $10::text[], $11::text[], $12::boolean[])
                    AS v(element_key, dimension_key, ordinal, value_numeric, value_text, value_boolean, value_date,
                         unit_code, state, not_available_reason, carried_forward)
            WHERE r.id = $1
      ON CONFLICT (report_id, element_key, dimension_key, ordinal) DO UPDATE
              SET value_numeric        = EXCLUDED.value_numeric,
                  value_text           = EXCLUDED.value_text,
                  value_boolean        = EXCLUDED.value_boolean,
                  value_date           = EXCLUDED.value_date,
                  unit_code            = EXCLUDED.unit_code,
                  state                = EXCLUDED.state,
                  not_available_reason = EXCLUDED.not_available_reason,
                  carried_forward      = EXCLUDED.carried_forward,
                  origin               = 'reported',
                  explanation          = NULL,
                  updated_at           = now()
            -- The single write's guard (task 38.4), per row: a computed or overridden figure is not typed over.
            WHERE report_disclosure_value.origin = 'reported'
               OR (report_disclosure_value.origin = 'calculated' AND report_disclosure_value.value_numeric IS NULL)
        RETURNING element_key, dimension_key, ordinal`,
          [
            reportId,
            column((value) => value.key.elementKey),
            column((value) => value.key.dimensionKey),
            column((value) => value.key.ordinal),
            column((value) => value.contents.valueNumeric),
            column((value) => value.contents.valueText),
            column((value) => value.contents.valueBoolean),
            column((value) => value.contents.valueDate),
            column((value) => value.contents.unitCode),
            column((value) => value.contents.state),
            column((value) => value.contents.notAvailableReason),
            column((value) => value.contents.carriedForward),
          ],
        ),
      );
      const wroteKeys = new Set(
        written.map((row) => naturalKey({ elementKey: row.element_key, dimensionKey: row.dimension_key, ordinal: row.ordinal })),
      );
      // Every row of the report the flush named, read once: what was written, and what stands where nothing was.
      const standing = new Map(
        (
          await this.manager.query<DisclosureValueRow[]>(
            `SELECT ${VALUE_COLUMNS}
               FROM ${STORED_VALUES}
              WHERE figure.report_id = $1
                AND (figure.element_key, figure.dimension_key, figure.ordinal)
                    IN (SELECT * FROM unnest($2::text[], $3::text[], $4::int[]))`,
            [
              reportId,
              column((value) => value.key.elementKey),
              column((value) => value.key.dimensionKey),
              column((value) => value.key.ordinal),
            ],
          )
        )
          .map(toValue)
          .map((value) => [naturalKey(value), value] as const),
      );
      const stored: DisclosureValue[] = [];
      const computed: DisclosureValueKey[] = [];
      for (const value of writes) {
        const key = naturalKey(value.key);
        const row = standing.get(key);
        if (wroteKeys.has(key) && row !== undefined) stored.push(row);
        // The guard declined it: a figure stands there that is not the reporter's.
        else if (row !== undefined && row.origin !== DISCLOSURE_ORIGIN.REPORTED) computed.push(value.key);
        // Nothing written and nothing standing: the report is not the tenant's, as `write` answers it.
        else throw new ReportNotEditableError();
      }
      return { stored, computed };
    } catch (error) {
      return translate(error);
    }
  }

  /**
   * Answers whether a row was removed rather than throwing on a miss: deleting a field nobody
   * answered is the caller's intended end state, not an error.
   *
   * **A locked report refuses this, and the refusal comes from the trigger like every other write
   * to this table.** `translate` turns its `45001` into `ReportNotEditableError`, and since task 214 an archived
   * entity's `45002` into `ReportEntityArchivedError` (`report-write-refusal.ts`). That the lock
   * reaches `DELETE` at all is task 34.1's recorded hole, closed by
   * `1789430400000-locked-disclosure-delete.ts` — see it for why a cascade does not trip the guard,
   * which is measured there rather than assumed.
   */
  async remove(key: DisclosureValueKey): Promise<boolean> {
    try {
      const removed = returnedRows<{ id: string }>(
        await this.manager.query(
          `DELETE FROM core.report_disclosure_value
            WHERE report_id = $1 AND element_key = $2 AND dimension_key = $3 AND ordinal = $4
        RETURNING id`,
          [key.reportId, key.elementKey, key.dimensionKey, key.ordinal],
        ),
      );
      return removed.length > 0;
    } catch (error) {
      return translate(error);
    }
  }
  /**
   * A figure the carbon calculator stands behind (task 38.4) — `writeDerived`'s statement with the explanation beside
   * the origin. The state is FR-30's, as everywhere: a figure of zero is a nil return, and no figure an
   * empty row in `ok`, since a row holds answers only (182/17, task 41.2).
   */
  async writeFigure(value: {
    key: DisclosureValueKey;
    valueNumeric: string | null;
    origin: DisclosureOrigin;
    explanation: string | null;
  }): Promise<DisclosureValue> {
    const state =
      value.valueNumeric === null
        ? EMPTY_DISCLOSURE_STATE
        : answeredState({ valueNumeric: value.valueNumeric, state: DISCLOSURE_STATE.OK });
    try {
      const rows = returnedRows<DisclosureValueRow>(
        await this.manager.query(
          `WITH written AS (
           INSERT INTO core.report_disclosure_value (
               organization_id, report_id, element_key, dimension_key, ordinal,
               value_numeric, state, origin, explanation)
           SELECT r.organization_id, r.id, $2, $3, $4, $5, $6, $7, $8
             FROM core.report r
            WHERE r.id = $1
      ON CONFLICT (report_id, element_key, dimension_key, ordinal) DO UPDATE
              SET value_numeric = EXCLUDED.value_numeric,
                  state         = EXCLUDED.state,
                  origin        = EXCLUDED.origin,
                  explanation   = EXCLUDED.explanation,
                  updated_at    = now()
        RETURNING *)
           SELECT ${VALUE_COLUMNS} FROM ${valuesOf('written')}`,
          [
            value.key.reportId,
            value.key.elementKey,
            value.key.dimensionKey,
            value.key.ordinal,
            value.valueNumeric,
            state,
            value.origin,
            value.explanation,
          ],
        ),
      );
      return toValue(rows[0]);
    } catch (error) {
      return translate(error);
    }
  }

  /**
   * A computed figure, with its provenance (task 36.10).
   *
   * **`origin` is written here and nowhere else in this repository**, which is the whole reason this
   * is a second statement rather than a flag on `write`: `esg_app` holds `UPDATE` on the column, so
   * nothing but grants stops the ordinary path setting it — what stops it is that the ordinary path
   * has no way to say it.
   *
   * The state is FR-30's, computed from the value by the same function every other write uses: a
   * derived rate of zero is a **nil return**, an affirmative *no accidents in the period*, and a
   * derivation whose operands are not all present clears back to an empty row rather than to zero — in state `ok`, since a
   * row holds answers only (182/17, task 41.2).
   *
   * **Both columns, every time** (task 79.8): C8's exclusion answers in `value_boolean` and every other derivation in
   * `value_numeric`, and writing the pair means neither can keep a value its formula no longer gives. A derived *no* is
   * an answer in `ok`, as a typed one is; only a zero figure is a nil return.
   *
   * **And a reason or a carried mark a reporter left on the row goes with their answer** (task 290): B3's and B7's totals
   * were typed until they were worked out, so a row may be *not available* when its first part is entered, and the
   * table's own check refuses a reason beside any other state.
   */
  async writeDerived(value: {
    key: DisclosureValueKey;
    valueNumeric: string | null;
    valueBoolean: boolean | null;
  }): Promise<DisclosureValue> {
    const state =
      value.valueNumeric === null
        ? EMPTY_DISCLOSURE_STATE
        : answeredState({ valueNumeric: value.valueNumeric, state: DISCLOSURE_STATE.OK });
    try {
      const rows = returnedRows<DisclosureValueRow>(
        await this.manager.query(
          `WITH written AS (
           INSERT INTO core.report_disclosure_value (
               organization_id, report_id, element_key, dimension_key, ordinal,
               value_numeric, value_boolean, state, origin)
           SELECT r.organization_id, r.id, $2, $3, $4, $5, $6, $7, $8
             FROM core.report r
            WHERE r.id = $1
      ON CONFLICT (report_id, element_key, dimension_key, ordinal) DO UPDATE
              SET value_numeric = EXCLUDED.value_numeric,
                  value_boolean = EXCLUDED.value_boolean,
                  state         = EXCLUDED.state,
                  origin        = EXCLUDED.origin,
                  not_available_reason = NULL,
                  carried_forward      = false,
                  updated_at    = now()
        RETURNING *)
           SELECT ${VALUE_COLUMNS} FROM ${valuesOf('written')}`,
          [
            value.key.reportId,
            value.key.elementKey,
            value.key.dimensionKey,
            value.key.ordinal,
            value.valueNumeric,
            value.valueBoolean,
            state,
            DISCLOSURE_ORIGIN.CALCULATED,
          ],
        ),
      );
      return toValue(rows[0]);
    } catch (error) {
      return translate(error);
    }
  }

}

/** A value's natural key as one string — the four columns of the table's `UNIQUE`, in order. */
const naturalKey = (key: { readonly elementKey: string; readonly dimensionKey: string; readonly ordinal: number }): string =>
  JSON.stringify([key.elementKey, key.dimensionKey, key.ordinal]);
