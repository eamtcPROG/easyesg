'use client';

import type { Appearance } from '@easyesg/contracts';
import {
  createContext,
  startTransition,
  use,
  useCallback,
  useMemo,
  useOptimistic,
  useState,
  type ReactNode,
} from 'react';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { API_OUTCOME, type ApiFailure } from '@/lib/api-outcome';
import { chooseAppearanceAction } from '../actions/actions';

/**
 * How the interface is drawn for the person signed in, held once for the signed-in frame (task 288; `design_spec.md` §4.2,
 * OQ-14).
 *
 * **Drawn as an element carrying `data-appearance`, which the token cascade reads** (`tokens.css`'s dark scheme). An
 * element of the frame's rather than an attribute on `<html>`: the document belongs to the root layout, which the
 * prerendered home shares and which reads no session. A page read signed out draws no such element and follows the device.
 *
 * **The choice shows before it is kept**, and goes back if it is refused. `useOptimistic` holds it for as long as the
 * write takes, and what stands afterwards is the session's own value, arriving with the page the renewed session renders.
 *
 * **Above both controls that offer it** — the band's menu and the compact drawer, which closes on the press — for the
 * switch's reason (`organization-switch-provider.tsx`): a refusal answered into a closed drawer would be told to nobody.
 */
export interface AppearanceValue {
  readonly appearance: Appearance;
  readonly choose: (appearance: Appearance) => void;
  /** The last choice's refusal, until the next choice. */
  readonly failure: ApiFailure | null;
}

const AppearanceContext = createContext<AppearanceValue | null>(null);

export function AppearanceProvider({
  kept,
  children,
}: {
  /** What the session says the account chose. */
  readonly kept: Appearance;
  readonly children: ReactNode;
}) {
  const [appearance, showAhead] = useOptimistic(kept);
  const [failure, setFailure] = useState<ApiFailure | null>(null);

  const choose = useCallback(
    (next: Appearance) => {
      startTransition(async () => {
        showAhead(next);
        const outcome = await answerOrUnreachable(chooseAppearanceAction({ appearance: next }));
        startTransition(() => setFailure(outcome.status === API_OUTCOME.Ok ? null : outcome));
      });
    },
    [showAhead],
  );

  const value = useMemo<AppearanceValue>(() => ({ appearance, choose, failure }), [appearance, choose, failure]);

  return (
    <AppearanceContext.Provider value={value}>
      <div hidden data-appearance={appearance} />
      {children}
    </AppearanceContext.Provider>
  );
}

/** Throws outside the frame, as the switch's and the sign-out's do: a control wired to nothing would look the same. */
export function useAppearance(): AppearanceValue {
  const value = use(AppearanceContext);
  if (value === null) throw new Error('useAppearance needs the AppearanceProvider the signed-in frame renders');
  return value;
}
