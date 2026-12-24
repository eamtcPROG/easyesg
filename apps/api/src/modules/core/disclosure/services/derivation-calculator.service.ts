import { Injectable } from '@nestjs/common';
import type { AxisShapes } from '../interfaces/axis-shape.interface';
import type { DerivationRecalculator } from '../interfaces/derivation.interface';
import type { DisclosureValue } from '../models/disclosure-value.model';
import { rowsWorkedOut } from '../domain/derivation-rows';

import type { DisclosureValueStore } from '../interfaces/disclosure-value-store.interface';
import type { DerivationInputStore } from '../interfaces/derivation-input-store.interface';
import { OPERAND_SOURCE, derivedAnswer, type Derivation } from '../models/derivation.model';
import type { Derivations } from '../interfaces/derivation.interface';

/**
 * Recompute the figures EFRAG derives, after something they are computed from moves (task 36.10).
 *
 * **Only the derivations a write actually touched.** Autosave writes on every settled field, and
 * recomputing every registered derivation on a B2 narrative keystroke would be two reads and two writes for an answer
 * that cannot have changed. `touchedBy` is a set membership test over the operand keys, which is the
 * whole of the optimisation and needs no invalidation to go stale.
 *
 * **A derivation is recomputed whole, from the store, never from the command.** The command carries
 * the field that just moved; the formula needs all of its operands, and the others are wherever the
 * last write left them. Computing from the command plus remembered state is how a rate comes to
 * reflect an accident count from one request and a headcount from another.
 *
 * **An unanswerable derivation clears the figure rather than leaving it.** A rate whose operands are
 * no longer all present is not *the old rate* — it is no rate, and a stale computed number carrying
 * `origin = 'calculated'` says the system stands behind an answer it can no longer produce.
 */
@Injectable()
export class DerivationCalculator implements DerivationRecalculator {
  constructor(
    private readonly derivations: Derivations,
    private readonly values: DisclosureValueStore,
    private readonly inputs: DerivationInputStore,
    // Which members a derivation's axis is worked out at: a target axis' two years, a classification's held kinds.
    private readonly axisShapes: Pick<AxisShapes, 'targetAxes' | 'classificationAxes'>,
  ) {}

  /**
   * Recompute every derivation one of `touched` feeds, and answer what was written.
   *
   * `touched` names element keys, input keys, or both — a disclosure write supplies the first and a
   * derivation-input write the second, and a derivation reads from both kinds, so one parameter that
   * holds either is the shape that does not need the caller to know which sources a formula uses.
   */
  async recompute(command: {
    readonly reportId: string;
    readonly standard: string;
    readonly touched: ReadonlySet<string>;
    readonly members?: ReadonlySet<string>;
  }): Promise<readonly DisclosureValue[]> {
    const registered = [...this.derivations.all({ standard: command.standard }).values()].filter(
      (derivation) => touchedBy(derivation, command.touched),
    );
    if (registered.length === 0) return [];

    // One read of each store for however many derivations qualify, rather than one per derivation:
    // three of the four registered derivations read B1's headcount today, so a per-derivation read would fetch it repeatedly.
    const [values, inputs] = await Promise.all([
      this.values.forReport({ reportId: command.reportId }),
      this.inputs.forReport({ reportId: command.reportId }),
    ]);

    // The undimensioned row is what a derivation reads: every operand of the rates is a whole-report figure, and a rate
    // computed per pollutant or per country would be a different disclosure than the one the taxonomy carries. **And a
    // target axis' two years, for a derivation that holds along one** (task 79.3): C3's base-year total is the sum of
    // its base-year parts, keyed here by element and member.
    const byRow = new Map(
      values
        .filter((value) => value.ordinal === 0)
        .map((value) => [rowOf(value.elementKey, value.dimensionKey), value.valueNumeric]),
    );
    const byInput = new Map(inputs.map((input) => [input.inputKey, input.valueNumeric]));
    const targets = this.axisShapes.targetAxes({ standard: command.standard });
    const classifications = this.axisShapes.classificationAxes({ standard: command.standard });

    const written: DisclosureValue[] = [];
    for (const derivation of registered) {
      const rows = rowsWorkedOut({
        derivation,
        targets,
        classifications,
        moved: command.members ?? NO_MEMBERS,
        holds: ({ elementKey, dimensionKey }) => byRow.has(rowOf(elementKey, dimensionKey)),
      });
      for (const dimensionKey of rows) {
        const operands: Record<string, string | null> = {};
        for (const [name, operand] of Object.entries(derivation.operands)) {
          operands[name] =
            operand.from === OPERAND_SOURCE.DISCLOSURE
              ? (byRow.get(rowOf(operand.key, operand.member ?? dimensionKey)) ?? null)
              : // The published offer stands in for an input nobody has answered, which is what makes
                // EFRAG's 2 000-hour default reachable without writing a row on the reporter's behalf.
                (byInput.get(operand.key) ?? operand.fallback);
        }
        written.push(
          await this.values.writeDerived({
            key: { reportId: command.reportId, elementKey: derivation.element, dimensionKey, ordinal: 0 },
            // A figure, or a yes or a no for C8's exclusion (task 79.8) — the formula decides the column.
            ...derivedAnswer({ formula: derivation.formula, operands }),
          }),
        );
      }
    }
    return written;
  }
}

/** What a write that reached no classification moved. */
const NO_MEMBERS: ReadonlySet<string> = new Set();

/** One stored row's key at ordinal 0 — the element and the member, which together name a figure. */
const rowOf = (elementKey: string, dimensionKey: string): string => `${elementKey}\u0000${dimensionKey}`;

/** Does this derivation read any of the keys that just moved? */
const touchedBy = (derivation: Derivation, touched: ReadonlySet<string>): boolean =>
  Object.values(derivation.operands).some((operand) => touched.has(operand.key));
