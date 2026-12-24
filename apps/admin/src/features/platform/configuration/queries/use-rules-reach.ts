import { useMutation, useQuery } from '@tanstack/react-query';
import { API_OUTCOME, type ApiFailure, type RuleRevisionRequest } from '@easyesg/contracts';
import { followedStanding, reachStanding, refusalOf, type ReachStanding } from '../tools/editing/rules-reach';
import { SET_ACT, type AskedAct } from '../tools/editing/set-acts';
import { previewPublication, previewReversion, rulesReachQuery, type RuleSetAddress } from './rules-console';

/** The acts whose reach is counted: giving a draft up reaches nobody. */
export type ReachingAct = Exclude<AskedAct, { readonly act: typeof SET_ACT.DISCARD }>;

interface Counting {
  readonly asked: ReachingAct;
  /** What the operator read, which a publication is judged by and its preview with it. */
  readonly read: RuleRevisionRequest['read'];
}

export interface RulesReach {
  readonly standing: ReachStanding;
  /** Has it counted, or counted again. What the change itself would be refused for goes to `onRefused` instead. */
  readonly count: (counting: Counting) => void;
  /** The question was withdrawn: what is still on its way answers nobody. */
  readonly stop: () => void;
}

/**
 * How many an act on one set reaches, asked as its dialogue opens (task 296; UX-123; `architecture.md` §12.5.6's
 * task-296 row (1), (4), (6)).
 *
 * **Having it counted is a mutation and following the count is a query.** The first is what a press asks for, and may
 * leave the worker a question; the second reads the same count until it is in. The refusal's callback is the call's own
 * and not the hook's, so one that comes after `stop` closes no other dialogue.
 */
export function useRulesReach(input: {
  readonly set: RuleSetAddress;
  readonly onRefused: (refused: { readonly asked: ReachingAct; readonly failure: ApiFailure }) => void;
}): RulesReach {
  const { set, onRefused } = input;
  const { data, submittedAt, mutate, reset } = useMutation({
    mutationFn: ({ asked, read }: Counting) =>
      asked.act === SET_ACT.PUBLISH
        ? previewPublication({ ...set, request: { ...asked.content, read } })
        : previewReversion({ ...set, revision: asked.revision }),
  });
  const id = data?.status === API_OUTCOME.Ok ? data.value.id : null;
  const following = useQuery(rulesReachQuery({ id, askedAt: submittedAt }));

  return {
    standing: reachStanding({
      asked: data,
      followed: followedStanding({ followed: following.data, waitedMs: following.dataUpdatedAt - submittedAt }),
    }),
    count: (counting) =>
      mutate(counting, {
        onSuccess: (outcome) => {
          const failure = refusalOf(outcome);
          if (failure !== null) onRefused({ asked: counting.asked, failure });
        },
      }),
    stop: reset,
  };
}
