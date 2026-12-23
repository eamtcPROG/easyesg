import { useMutation, useQueryClient } from '@tanstack/react-query';
import { API_OUTCOME, type ApiFailure, type ApiOutcome, type RuleFamilySet, type RulesConsole } from '@easyesg/contracts';
import { useCallback, useReducer, type ActionDispatch } from 'react';
import type { ReachStanding } from '../tools/editing/rules-reach';
import {
  NO_ACT,
  SET_ACT,
  SET_ACT_EVENT,
  SET_NOTICE,
  setActsReducer,
  type AskedAct,
  type RuleSetContent,
  type SetAct,
  type SetActEvent,
  type SetActsState,
} from '../tools/editing/set-acts';
import {
  SET_EVENT,
  admitsReading,
  isUnsaved,
  openSet,
  readSent,
  setEditorReducer,
  type SetEditorState,
  type SetEvent,
  type WorkingSet,
} from '../tools/editing/set-editor';
import { RULES_CONSOLE_QUERY_KEY, discardRuleDraft, publishRules, revertRules, saveRuleDraft } from './rules-console';
import { useRulesReach } from './use-rules-reach';

/** A save goes out as it is pressed; every other act is asked about first. */
type Saved<T, H> = {
  readonly act: typeof SET_ACT.SAVE;
  readonly working: WorkingSet<T, H>;
  readonly content: RuleSetContent;
};
type Sent<T, H> = Saved<T, H> | AskedAct;

/** What came of one: the revision it left in force, or the draft it saved. */
type Answered =
  | { readonly draft: RuleFamilySet['draft'] }
  | { readonly revision: number };

const answered = <T>(outcome: ApiOutcome<T>, read: (value: T) => Answered): ApiOutcome<Answered> =>
  outcome.status === API_OUTCOME.Ok ? { ...outcome, value: read(outcome.value) } : outcome;

export interface RuleSetEditing<T, H> {
  readonly state: SetEditorState<T, H>;
  readonly dispatch: ActionDispatch<[SetEvent<T, H>]>;
  readonly unsaved: boolean;
  readonly acts: SetActsState;
  readonly act: ActionDispatch<[SetActEvent]>;
  /** Closes what came of the last act. The same function for as long as the set is on screen. */
  readonly dismiss: () => void;
  readonly busy: boolean;
  readonly save: (saved: Omit<Saved<T, H>, 'act'>) => void;
  /** Opens the question before an act, and has counted how many it reaches. */
  readonly ask: (asked: AskedAct) => void;
  /** Closes the question with nothing done. */
  readonly withdraw: () => void;
  /** Makes the act that is being asked about. */
  readonly confirm: () => void;
  /** How many the act being asked about reaches; of a draft given up, which reaches nobody, it says nothing. */
  readonly reach: ReachStanding;
}

/**
 * One set of A-05 while it is edited, with its acts on the wire (task 295): the two reducers of `tools/editing/`, and
 * what each answer of the api means to them.
 *
 * **A save writes its answer into the reading** rather than reading again. Reading again could fail, and what stands on
 * the screen then is the reading's failure, over work that was saved. **An act that changes what is in force reads
 * again**, there being nothing unsaved left to lose, and so does a refusal for somebody else's change: the operator
 * takes theirs back and finds the colleague's.
 *
 * **Having an act's reach counted is judged as the act would be** (task 296; §12.5.6's task-296 row (6)), so a refusal
 * then is the act's own: the question closes and the set says why, as it does when the act itself is refused.
 */
export function useRuleSet<T, H>(input: {
  readonly set: RuleFamilySet;
  /** What the store holds to edit, or `null` where a revision must be started first. */
  readonly open: (set: RuleFamilySet) => WorkingSet<T, H> | null;
}): RuleSetEditing<T, H> {
  const { set, open } = input;
  const { family, scope } = set;
  const queryClient = useQueryClient();
  const [state, dispatch] = useReducer(setEditorReducer<T, H>, set, (reading) => openSet({ reading, opened: open(reading) }));
  const [acts, act] = useReducer(setActsReducer, NO_ACT);

  // During the render that brought it, not in an effect after: a table must not be drawn once from the older reading.
  if (admitsReading(state, set)) dispatch({ type: SET_EVENT.READ, reading: set, opened: open(set) });

  const refused = async (refusal: { readonly act: SetAct; readonly failure: ApiFailure }) => {
    act({ type: SET_ACT_EVENT.ANSWERED, notice: { kind: SET_NOTICE.REFUSED, ...refusal } });
    if (refusal.failure.status === API_OUTCOME.Problem && refusal.failure.problem.status === CONFLICT) {
      await queryClient.invalidateQueries({ queryKey: RULES_CONSOLE_QUERY_KEY });
    }
  };

  const reach = useRulesReach({
    set: { family, scope },
    onRefused: ({ asked, failure }) => void refused({ act: asked.act, failure }),
  });

  const { mutate, isPending } = useMutation({
    mutationFn: async (sent: Sent<T, H>): Promise<ApiOutcome<Answered>> => {
      const read = readSent(state);
      switch (sent.act) {
        case SET_ACT.SAVE:
          return answered(await saveRuleDraft({ family, scope, request: { ...sent.content, read } }), (draft) => ({ draft }));
        case SET_ACT.PUBLISH:
          return answered(await publishRules({ family, scope, request: { ...sent.content, read } }), ({ revision }) => ({ revision }));
        case SET_ACT.DISCARD:
          return answered(await discardRuleDraft({ family, scope, draftedAt: sent.draftedAt }), () => ({ draft: null }));
        case SET_ACT.REVERT:
          return answered(await revertRules({ family, scope, revision: sent.revision }), ({ revision }) => ({ revision }));
      }
    },
    onMutate: () => act({ type: SET_ACT_EVENT.SENT }),
    onSuccess: async (outcome, sent) => {
      if (outcome.status !== API_OUTCOME.Ok) {
        await refused({ act: sent.act, failure: outcome });
        return;
      }
      const draft = 'draft' in outcome.value ? outcome.value.draft : null;
      if (sent.act === SET_ACT.SAVE && draft !== null) {
        dispatch({ type: SET_EVENT.SAVED, saved: sent.working, draftedAt: draft.draftedAt });
        queryClient.setQueryData<ApiOutcome<RulesConsole>>(RULES_CONSOLE_QUERY_KEY, (held) => withDraft(held, { set, draft }));
      } else {
        dispatch({ type: SET_EVENT.SETTLED });
        await queryClient.invalidateQueries({ queryKey: RULES_CONSOLE_QUERY_KEY });
      }
      const revision = 'revision' in outcome.value ? outcome.value.revision : set.nextRevision;
      act({ type: SET_ACT_EVENT.ANSWERED, notice: { kind: SET_NOTICE.DONE, act: sent.act, revision } });
    },
  });

  const dismiss = useCallback(() => act({ type: SET_ACT_EVENT.DISMISSED }), [act]);

  return {
    state,
    dispatch,
    unsaved: isUnsaved(state),
    acts,
    act,
    dismiss,
    busy: isPending,
    save: (saved) => mutate({ act: SET_ACT.SAVE, ...saved }),
    ask: (asked) => {
      act({ type: SET_ACT_EVENT.ASKED, asked });
      if (asked.act !== SET_ACT.DISCARD) reach.count({ asked, read: readSent(state) });
    },
    withdraw: () => {
      act({ type: SET_ACT_EVENT.WITHDRAWN });
      reach.stop();
    },
    confirm: () => {
      if (acts.asked !== null) mutate(acts.asked);
    },
    reach: reach.standing,
  };
}

/** The api's answer to what somebody else changed first. */
const CONFLICT = 409;

const withDraft = (
  held: ApiOutcome<RulesConsole> | undefined,
  saved: { readonly set: RuleFamilySet; readonly draft: NonNullable<RuleFamilySet['draft']> },
): ApiOutcome<RulesConsole> | undefined =>
  held?.status !== API_OUTCOME.Ok
    ? held
    : {
        ...held,
        value: {
          ...held.value,
          sets: held.value.sets.map((each) =>
            each.family === saved.set.family && each.scope === saved.set.scope ? { ...each, draft: saved.draft } : each,
          ),
        },
      };
