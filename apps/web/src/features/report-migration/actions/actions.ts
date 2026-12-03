'use server';

import type { ApiOutcome } from '@/lib/api-outcome';
import { api } from '@/server/api/api-client';

/**
 * S-49's two decisions (task 67.20; UC-79; 182/43) — each a POST with no body, answered 204. **Neither revalidates the
 * screen.** In a Server Action `revalidatePath` re-renders the current route into the same response, where the section
 * now reads *nothing to decide* and draws it in place of the review — unmounting the outcome the reader was about to be
 * shown, so *the report stays on the new version* was lost to a generic notice whenever the new tree was committed first
 * (task 263's journey found it, Stage 4's close). The review states the outcome; a later visit renders the route afresh,
 * as every dynamic route does.
 */
export async function keepMigratedReportAction(input: { readonly reportId: string }): Promise<ApiOutcome<null>> {
  return api.post<Record<string, never>, null>(`/reports/${input.reportId}/migration/acceptance`, {});
}

export async function putReportBackAction(input: { readonly reportId: string }): Promise<ApiOutcome<null>> {
  return api.post<Record<string, never>, null>(`/reports/${input.reportId}/migration/decline`, {});
}
