'use client';

import type { CalcFactorSource } from '@easyesg/contracts';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useAutosaveActions } from '@/features/wizard/components/providers/autosave-context';
import {
  LINE_EDIT,
  LINE_REFUSAL,
  figureEdit,
  monthEdit,
  nameEdit,
  overrideEdit,
  reasonEdit,
  unitEdit,
  type LineEdit,
  type LineRefusal,
} from '../../tools/line-edits';
import { storedEntry, type LineEntry } from '../../tools/line-entry';
import type { LineView } from '../../tools/lines';
import { CALCULATOR_MESSAGES } from '../shared/calculator-messages';

/**
 * What a line's card may do to its line (tasks 39.1, 291): how it is being entered, the unit in force, and each edit
 * sent — **every one the line's whole write, into the wizard's queue** (§12.5.6's task-39 row (2)), or answered with why
 * it was not. `tools/line-edits.ts` decides what an edit comes to; this words its refusals and hands its writes on.
 *
 * **Two pieces of state, and they are independent**: the entry the reader has chosen before the line holds it
 * (`line-entry.ts`), and a unit chosen before the figure that needs it. Neither moves with the other, so they are two
 * `useState`s rather than one reducer.
 */
export function useLineEntry({
  line,
  source,
  months,
}: {
  readonly line: LineView;
  readonly source: CalcFactorSource | undefined;
  /** How many months the period spans, `0` where it offers no monthly form. */
  readonly months: number;
}) {
  const t = useTranslations(CALCULATOR_MESSAGES);
  const { change } = useAutosaveActions();
  const [chosen, setChosen] = useState<LineEntry | null>(null);
  const [unitChoice, setUnitChoice] = useState<string | null>(null);
  const units = source?.units ?? (line.unitCode === null ? [] : [line.unitCode]);
  const unit = line.unitCode ?? unitChoice ?? (units.length === 1 ? units[0] : null);

  const words: Readonly<Record<LineRefusal, string>> = {
    [LINE_REFUSAL.REQUIRED]: t('line.required'),
    [LINE_REFUSAL.UNIT]: t('add.unitRequired'),
    [LINE_REFUSAL.NO_MONTH]: t('months.noTotal'),
    [LINE_REFUSAL.REASON]: t('add.reasonRequired'),
  };
  /** Sends the edit, or answers why it was not sent. */
  const send = (edit: LineEdit): string | null => {
    if (edit.kind === LINE_EDIT.REFUSED) return words[edit.why];
    if (edit.kind === LINE_EDIT.WRITE) change({ lineId: line.id, line: edit.request });
    return null;
  };

  return {
    entry: chosen ?? storedEntry(line),
    units,
    unit,
    onEntry: setChosen,
    onQuantity: (value: string | null) => send(figureEdit({ line, value, unit })),
    onMonth: ({ index, value }: { readonly index: number; readonly value: string | null }) =>
      send(monthEdit({ line, index, value, unit, length: months })),
    onReason: (reason: string) => send(reasonEdit({ line, reason })),
    onName: (name: string) => send(nameEdit({ line, name })),
    onUnit: (code: string): void => {
      const edit = unitEdit({ line, unit: code });
      // Nothing to write it with yet: remembered here until a figure needs it.
      if (edit.kind === LINE_EDIT.UNCHANGED) setUnitChoice(code);
      else send(edit);
    },
    onOverride: (override: { readonly tonnesCo2e: string; readonly explanation: string } | null): void => {
      send(overrideEdit({ line, override }));
    },
    onRemove: (): void => change({ lineId: line.id, removed: true }),
  };
}

export type LineEntryActions = ReturnType<typeof useLineEntry>;
