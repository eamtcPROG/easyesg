'use client';

import type { CalcFactorSource } from '@easyesg/contracts';
import { useState } from 'react';
import type { Computation } from '../../tools/computation';
import { FIGURE_UNIT } from '../../tools/figure-unit';
import { LINE_DISPLAY, lineDisplay } from '../../tools/line-display';
import { LINE_ENTRY } from '../../tools/line-entry';
import { lineName } from '../../tools/line-name';
import type { LineView } from '../../tools/lines';
import { useCalculatorWords } from '../shared/use-calculator-words';
import styles from '../styles/line-card.module.css';
import { LineBar } from './line-bar';
import { LineCells } from './line-cells';
import { LineDerivation } from './line-derivation';
import { LineHead } from './line-head';
import { LineMonths } from './line-months';
import { LineOverride } from './line-override';
import { LineReason } from './line-reason';
import { useLineEntry } from './use-line-entry';
import { useMeasure } from './use-measure';

/**
 * One invoice line as a card (tasks 39.1, 291; UC-32, FR-33, UX-40, UX-41): what it is, how it is entered, what the bill
 * says and comes to, and beneath them whatever is open — the twelve months, the derivation, the reporter's own tonnes.
 * Editable after a calculation as the permanent record it is, and read as text where nothing may be written, without the
 * bar and the menu that would change it.
 *
 * **What the line does is `useLineEntry`'s, what it comes to is `lineDisplay`'s, and this decides which parts stand.**
 * Whether the form for the reporter's own tonnes is open is its one piece of state: the bar opens it and the form closes
 * it, and nothing else moves with it.
 */
export function LineCard({
  line,
  source,
  months,
  readOnly,
  computation,
  derivation,
}: {
  readonly line: LineView;
  /** The factor set's source the line names, or `undefined` where the set no longer carries it. */
  readonly source: CalcFactorSource | undefined;
  /** The monthly form's calendar months, or `null` where the period offers none. */
  readonly months: readonly string[] | null;
  readonly readOnly: boolean;
  /** The figures around the line, read once by the board (task 39.2). */
  readonly computation: Computation;
  /** Whether this line's derivation is the one the address opens, and the addresses that open and close it. */
  readonly derivation: { readonly open: boolean; readonly openHref: string; readonly closeHref: string };
}) {
  const { sourceName, unitName } = useCalculatorWords();
  const edit = useLineEntry({ line, source, months: months?.length ?? 0 });
  const measure = useMeasure(computation.precision);
  const [replacing, setReplacing] = useState(false);

  const name = lineName({ line, sourceName });
  const result = computation.results.get(line.id);
  const display = lineDisplay({ line, result, uncovered: computation.uncovered.has(line.id) });
  const computed = display.kind === LINE_DISPLAY.COMPUTED && result !== undefined ? result : null;
  const substitute =
    line.overrideTonnes === null || line.overrideExplanation === null
      ? null
      : { tonnes: line.overrideTonnes, reason: line.overrideExplanation, by: line.overriddenBy?.name ?? null };

  return (
    <li className={styles.card} data-open={derivation.open ? '' : undefined}>
      <LineHead line={line} source={source} name={name} readOnly={readOnly} edit={edit} />

      {edit.entry === LINE_ENTRY.REASON ? (
        <LineReason
          reason={line.notAvailableReason}
          readOnly={readOnly}
          onReason={edit.onReason}
          onMeasured={() => edit.onEntry(LINE_ENTRY.FIGURE)}
        />
      ) : (
        <>
          {readOnly ? null : (
            <LineBar
              name={name}
              entry={edit.entry}
              offersMonths={months !== null}
              onEntry={edit.onEntry}
              replacing={replacing}
              onReplace={computed === null || substitute !== null ? null : () => setReplacing(!replacing)}
            />
          )}
          <LineCells
            line={line}
            months={months}
            readOnly={readOnly}
            edit={edit}
            display={display}
            measure={measure}
            derivation={derivation}
          />
          {edit.entry === LINE_ENTRY.MONTHS && months !== null ? (
            <LineMonths
              name={name}
              months={months}
              values={line.monthlyQuantities}
              unit={edit.unit === null ? null : unitName(edit.unit)}
              readOnly={readOnly}
              onMonth={edit.onMonth}
            />
          ) : null}
          {derivation.open && computed !== null && source !== undefined && line.quantity !== null && line.unitCode !== null ? (
            <LineDerivation
              quantity={line.quantity}
              unit={line.unitCode}
              source={source}
              result={computed}
              setLabel={computation.setLabel ?? ''}
              precision={computation.precision}
            />
          ) : null}
          {computed === null || (substitute === null && !replacing) ? null : (
            <LineOverride
              substitute={substitute}
              computed={measure.rounded({
                value: computed.computedTonnesCo2e ?? computed.tonnesCo2e ?? '0',
                unit: FIGURE_UNIT.TONNES,
              })}
              open={replacing}
              readOnly={readOnly}
              onOpen={() => setReplacing(true)}
              onClose={() => setReplacing(false)}
              onWrite={edit.onOverride}
            />
          )}
        </>
      )}
    </li>
  );
}
