import { queryOptions } from '@tanstack/react-query';
import type {
  DiscardedRuleDraft,
  RevertRulesRequest,
  RuleDraft,
  RuleFamily,
  RuleRevisionRequest,
  RuleVersion,
  RulesConsole,
  RulesVocabulary,
} from '@easyesg/contracts';
import { api } from '~/realm/api/api-client';

/**
 * A-05's two reads and its four acts (tasks 67.8, 295), through the realm's one client.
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
