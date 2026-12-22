import { API_OUTCOME, type ApiOutcome } from '@easyesg/contracts';
import { createContext, use, useCallback, useMemo, useReducer, type ReactNode } from 'react';
import type { CredentialsArrival } from '../../../tools/credentials-arrival';
import {
  CREDENTIALS_EVENT,
  credentialsReducer,
  initialCredentialsState,
  type CredentialsEvent,
  type CredentialsState,
  type OpenableStage,
} from '../../../tools/credentials-state';

/**
 * **Admission test** (`shared-admission-test`): a file here is read by more than one region folder of
 * A-19's `components/`, and belongs to none of them.
 *
 * A-19's screen state, in one place its cards read from (task 151) — S-28's `credentials-context.tsx` shape, for its
 * reason: what the cards need is the state's API, and threading it would restate that API at every child.
 *
 * **The writes are the cards' own `useMutation`s** — the console's data layer (§12.1) — where S-28 runs Server Actions
 * through one `perform`. What this provider owns is what every write shares: saying that it began, and turning its
 * answer into the event the reducer hears, so no card reads an outcome's discriminator.
 *
 * **It draws no field and owns no form since task 294**: each opened card asks for the current password in its own.
 *
 * **`useCallback` and `useMemo` are load-bearing**, S-28's reason: a context value rebuilt every render re-renders every
 * consumer, and `reactCompiler` is off (AD-9).
 */
interface CredentialsContextValue extends CredentialsState {
  /** A trigger's press. */
  readonly open: (stage: OpenableStage) => void;
  /** A cancel, or the codes put away. */
  readonly dismiss: () => void;
  /** The open card's write has begun. */
  readonly start: () => void;
  /**
   * An answer, as the event the screen hears: `onOk` says what a success means, and a refusal is one
   * branch, here, placed in the card that asked.
   */
  readonly settle: <T>(outcome: ApiOutcome<T>, onOk: (value: T) => CredentialsEvent) => void;
}

const CredentialsContext = createContext<CredentialsContextValue | null>(null);

/**
 * The screen's state, from anywhere inside it. Throws rather than answering `null`: a card rendered
 * outside the provider would otherwise fail as an undefined read somewhere unrelated to the mistake.
 */
export function useCredentials(): CredentialsContextValue {
  const value = use(CredentialsContext);
  if (value === null) {
    throw new Error('useCredentials must be used inside <CredentialsProvider>');
  }
  return value;
}

export function CredentialsProvider({
  arrival,
  children,
}: {
  readonly arrival: CredentialsArrival | undefined;
  readonly children: ReactNode;
}) {
  const [state, dispatch] = useReducer(credentialsReducer, arrival, initialCredentialsState);

  const open = useCallback((stage: OpenableStage) => dispatch({ type: CREDENTIALS_EVENT.OPENED, stage }), []);
  const dismiss = useCallback(() => dispatch({ type: CREDENTIALS_EVENT.DISMISSED }), []);
  const start = useCallback(() => dispatch({ type: CREDENTIALS_EVENT.ACTION_STARTED }), []);

  // Typed by lookup and taking plain parameters, not a destructured generic — `apps/web`'s
  // `credentials-context.tsx` records that the compiler's static analysis cannot preserve the
  // memoization through the latter.
  const settle = useCallback<CredentialsContextValue['settle']>((outcome, onOk) => {
    dispatch(
      outcome.status === API_OUTCOME.Ok
        ? onOk(outcome.value)
        : { type: CREDENTIALS_EVENT.ACTION_REFUSED, failure: outcome },
    );
  }, []);

  const value = useMemo<CredentialsContextValue>(
    () => ({ ...state, open, dismiss, start, settle }),
    [state, open, dismiss, start, settle],
  );

  return <CredentialsContext.Provider value={value}>{children}</CredentialsContext.Provider>;
}
