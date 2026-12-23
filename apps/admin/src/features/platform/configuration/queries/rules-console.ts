import { queryOptions } from '@tanstack/react-query';
import type {
  DiscardedRuleDraft,
  RevertRulesRequest,
  RuleDraft,
  RuleFamily,
  RuleReachAnswer,
  RuleRevisionRequest,
  RuleVersion,
  RulesConsole,
  RulesVocabulary,
} from '@easyesg/contracts';
import { api } from '~/realm/api/api-client';
import { REACH_STANDING, followedStanding } from '../tools/editing/rules-reach';

/**
 * A-05's reads and its four acts (tasks 67.8, 295), with how many an act reaches (task 296), through the realm's one
 * client.
 *
 * **The sets are read once and not again behind the operator's back** (UX-116 has no poll here): the console's client
 * reads afresh when a window comes back into view, and a read that failed then would put an error where an hour's edits
 * were. An act that changes what is in force reads again, and one made against an older reading is refused by the api.
 *
 * **The words are the release's** (OQ-43), so one read of them lasts as long as the page.
 */
export const RULES_CONSOLE_QUERY_KEY = ['admin', 'rules', 'sets'] as const;

export const rulesConsoleQuery = () =>
  queryOptions({
    queryKey: RULES_CONSOLE_QUERY_KEY,
    queryFn: () => api.get<RulesConsole>('/admin/rules'),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

export const rulesVocabularyQuery = () =>
  queryOptions({
    queryKey: ['admin', 'rules', 'vocabulary'] as const,
    queryFn: () => api.get<RulesVocabulary>('/admin/rules/vocabulary'),
    staleTime: Infinity,
  });

export interface RuleSetAddress {
  readonly family: RuleFamily;
  readonly scope: string;
}

const setPath = ({ family, scope }: RuleSetAddress): string =>
  `/admin/rules/${encodeURIComponent(family)}/${encodeURIComponent(scope)}`;

type Revised = RuleSetAddress & { readonly request: RuleRevisionRequest };

export const saveRuleDraft = ({ request, ...set }: Revised) =>
  api.put<RuleRevisionRequest, RuleDraft>(`${setPath(set)}/draft`, request);

export const publishRules = ({ request, ...set }: Revised) =>
  api.put<RuleRevisionRequest, RuleVersion>(setPath(set), request);

/** By the moment it was last saved: what a colleague saved since is not given up with it. */
export const discardRuleDraft = ({ draftedAt, ...set }: RuleSetAddress & { readonly draftedAt: number }) =>
  api.delete<undefined, DiscardedRuleDraft>(`${setPath(set)}/draft?draftedAt=${draftedAt}`);

export const revertRules = ({ revision, ...set }: RuleSetAddress & RevertRulesRequest) =>
  api.post<RevertRulesRequest, RuleVersion>(`${setPath(set)}/reversion`, { revision });

/** How many a publication would reach, judged as the publication would be and putting nothing in force (task 296). */
export const previewPublication = ({ request, ...set }: Revised) =>
  api.post<RuleRevisionRequest, RuleReachAnswer>(`${setPath(set)}/preview`, request);

export const previewReversion = ({ revision, ...set }: RuleSetAddress & RevertRulesRequest) =>
  api.post<RevertRulesRequest, RuleReachAnswer>(`${setPath(set)}/reversion/preview`, { revision });

/** How often a count the worker is making is asked after (`architecture.md` §12.5.6's task-296 row (1)). */
const REACH_POLL_MS = 1000;

/**
 * A count the worker is making, asked after until it is in or has been waited for long enough — by `followedStanding`,
 * which the dialogue reads too, so what it says and whether anything is still asked cannot part. `id` is null while there is
 * none to follow. A count in is never read again: it is of one question, and is not kept for ever.
 */
export const rulesReachQuery = ({ id, askedAt }: { readonly id: string | null; readonly askedAt: number }) =>
  queryOptions({
    queryKey: ['admin', 'rules', 'reach', id] as const,
    queryFn: () => api.get<RuleReachAnswer>(`/admin/rules/reach/${encodeURIComponent(id ?? '')}`),
    enabled: id !== null,
    staleTime: Infinity,
    refetchInterval: ({ state: { data, dataUpdatedAt } }) =>
      data !== undefined && followedStanding({ followed: data, waitedMs: dataUpdatedAt - askedAt }).kind === REACH_STANDING.COUNTING
        ? REACH_POLL_MS
        : false,
  });
