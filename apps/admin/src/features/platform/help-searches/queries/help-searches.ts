import { queryOptions } from '@tanstack/react-query';
import type { ApiOutcome, ChooseHelpSearchChipRequest, HelpSearchChip, HelpSearchConsole } from '@easyesg/contracts';
import type { Locale } from '@easyesg/i18n';
import { api } from '~/realm/api/api-client';

/**
 * A-23's read and its two writes (task 232), through the realm's one client — the outcome the answer, not a thrown
 * error. **No poll** (UX-116): a choice or a removal invalidates the key, and the api judges every write against what it
 * holds, whatever this cache says.
 */
export const HELP_SEARCHES_QUERY_KEY = ['admin', 'help-searches'] as const;

export const helpSearchesQuery = (locale: Locale) =>
  queryOptions({
    queryKey: [...HELP_SEARCHES_QUERY_KEY, locale],
    queryFn: () => api.get<HelpSearchConsole>(`/admin/help-searches?locale=${locale}`),
  });

/** Shows a search as one of S-32's *Others searched for* — at once, on A-08's log. */
export const chooseHelpSearchChip = (request: ChooseHelpSearchChipRequest): Promise<ApiOutcome<HelpSearchChip>> =>
  api.post<ChooseHelpSearchChipRequest, HelpSearchChip>('/admin/help-searches/chips', request);

/** Stops showing one — at once, on A-08's log. */
export const removeHelpSearchChip = (chipId: string): Promise<ApiOutcome<undefined>> =>
  api.delete<undefined, undefined>(`/admin/help-searches/chips/${encodeURIComponent(chipId)}`);
