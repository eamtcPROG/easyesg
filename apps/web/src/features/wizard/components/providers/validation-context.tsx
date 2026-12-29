'use client';

import type { Validation } from '@easyesg/contracts';
import type { FieldValue, Finding } from '@easyesg/validation';
import { createContext, use, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { createStateStore, type StateStore } from '@/client/selection/state-store';
import { useStoreSelector } from '@/client/selection/use-store-selector';
import type { ReadOnlyCause } from '@/lib/read-only-cause';
import type { InlineRules } from '@/server/data/validation';
import { answersHeld } from '../../tools/answers-held';
import { findingsByField } from '../../tools/findings-by-field';
import { stepFindings } from '../../tools/step-findings';
import { useAutosaveSelector } from './autosave-context';

/**
 * **The open step's verdicts, live** (task 42.1; FR-40, OQ-49; `architecture.md` §12.5.6's task-42 row (1)) — the
 * interpreter run in the browser over the answers the wizard holds, merged with the last run's findings for the rules
 * the step cannot evaluate, and handed to each field by the key the queue addresses it with.
 *
 * **Inside the autosave provider, reading its state**, because what is held — served, acknowledged, unacknowledged —
 * is that reducer's, and a verdict that followed anything else would contradict the field it sits on. It recomputes
 * when the held answers move, which is a commit (a blur), never a keystroke: the reducer learns of an answer when it
 * leaves its field (UX-34).
 *
 * **A provider rather than a prop threaded to every field**, for the autosave provider's reason: several regions read
 * the same verdicts — each field now, S-08's panel and the step heading with task 42.2 — and a provider around any one
 * of them would invite the others to compute their own.
 */
export interface ValidationContextValue {
  /**
   * The last run as the validation read answered it, or `null` where the read failed — held here so S-08 reads it from
   * the provider rather than as a second copy across the client boundary (`server-dedup-props`).
   */
  readonly validation: Validation | null;
}

const ValidationContext = createContext<ValidationContextValue | null>(null);

/** The step's live verdicts, published for the readers that select from them (tasks 244, 276.2). */
interface Verdicts {
  /** Each field's findings by the key the queue addresses it with — what a field selects its own from. */
  readonly byField: ReadonlyMap<string, readonly Finding[]>;
  /** The last run's findings the answers held now no longer raise, by `findingKey`. */
  readonly cleared: ReadonlySet<string>;
}
const VerdictsContext = createContext<StateStore<Verdicts> | null>(null);

/**
 * Why the reader cannot write, or `null` (task 272): what a finding's *what now* is chosen by. Its own context, beside the
 * verdicts rather than in the context value, because it is fixed for the page — a field reading it re-renders on
 * nothing, where reading the value would re-render every field each time the verdicts move (task 244).
 */
const ReaderContext = createContext<ReadOnlyCause | null>(null);

const NONE: readonly Finding[] = [];

export function ValidationProvider({
  served,
  rules,
  validation,
  prior,
  readOnly,
  children,
}: {
  /** The step's answers as the step read served them, projected on the server (`servedAnswers`). */
  readonly served: readonly FieldValue[];
  /** The rules a run would read and the report's scope, or `null` where they could not be read. */
  readonly rules: InlineRules | null;
  /** The last run as the validation read answered it, or `null` where the read failed. */
  readonly validation: Validation | null;
  /** Last year's comparable answers, for the year-over-year rule (FR-46). */
  readonly prior: readonly FieldValue[];
  /** Why the reader cannot write the report, as S-07's banner names it, or `null` where they can. */
  readonly readOnly: ReadOnlyCause | null;
  readonly children: ReactNode;
}) {
  // The two parts of the queue a verdict reads, selected (task 244): the provider re-renders when an answer is held
  // differently, not on a flush starting or the budget elapsing.
  const committed = useAutosaveSelector((state) => state.committed);
  const pending = useAutosaveSelector((state) => state.pending);
  const committedInputs = useAutosaveSelector((state) => state.committedInputs);

  // Expensive enough to keep off every render — the interpreter over the step's rules and rows — and it feeds a
  // context value, so it is recomputed only when what it reads moves (the rerender rule, by hand: no compiler here).
  const verdicts = useMemo<Verdicts>(() => {
    const lastRun = validation?.findings ?? NONE;
    const stepElements = new Set(served.map((answer) => answer.elementKey));
    const values = answersHeld({ served, state: { committed, pending, committedInputs } });
    const step = stepFindings({ rules, stepElements, served, values, prior, lastRun });
    return { byField: findingsByField(step.findings), cleared: step.cleared };
  }, [served, committed, pending, committedInputs, rules, prior, validation]);

  const value = useMemo<ValidationContextValue>(() => ({ validation }), [validation]);

  // **Each reader reads its own part, not the whole** (task 244): verdicts recomputed for an answer re-render the fields
  // whose findings changed and, since task 276.2, S-08 where what is cleared did — a function in the context value
  // re-rendered every one of them on every answer.
  const [published] = useState(() => createStateStore<Verdicts>(verdicts));
  useLayoutEffect(() => published.publish(verdicts), [published, verdicts]);

  return (
    <ReaderContext.Provider value={readOnly}>
      <VerdictsContext.Provider value={published}>
        <ValidationContext.Provider value={value}>{children}</ValidationContext.Provider>
      </VerdictsContext.Provider>
    </ReaderContext.Provider>
  );
}

/** The findings a field carries, most severe first — empty where none names it, and the field is OK (task 244). */
export function useFieldFindings(key: string): readonly Finding[] {
  const store = use(VerdictsContext);
  if (store === null) {
    throw new Error('useFieldFindings must be used within ValidationProvider (S-07).');
  }
  return useStoreSelector(store, ({ byField }) => byField.get(key) ?? NONE, sameFindings);
}

/**
 * The last run's findings the answers held now no longer raise, by `findingKey` (tasks 42.2, 276.2) — S-08 keeps each in
 * view as cleared since the last check. The same set until one is cleared or raised again.
 */
export function useClearedFindings(): ReadonlySet<string> {
  const store = use(VerdictsContext);
  if (store === null) {
    throw new Error('useClearedFindings must be used within ValidationProvider (S-07).');
  }
  return useStoreSelector(store, ({ cleared }) => cleared, sameKeys);
}

function sameKeys(previous: ReadonlySet<string>, next: ReadonlySet<string>): boolean {
  return previous.size === next.size && [...next].every((key) => previous.has(key));
}

/** One verdict per finding, in order: the same findings rendered twice say the same thing. */
function sameFindings(previous: readonly Finding[], next: readonly Finding[]): boolean {
  return previous.length === next.length && previous.every((finding, index) => finding === next[index] || sameFinding(finding, next[index]));
}

function sameFinding(a: Finding, b: Finding | undefined): boolean {
  return b !== undefined && JSON.stringify(a) === JSON.stringify(b);
}

export function useValidationContext(): ValidationContextValue {
  const value = use(ValidationContext);
  if (value === null) {
    throw new Error('useValidationContext must be used within ValidationProvider (S-07).');
  }
  return value;
}

/** Why the reader cannot write the report, or `null` where they can (task 272) — `null` outside the provider too. */
export function useReaderCause(): ReadOnlyCause | null {
  return use(ReaderContext);
}
