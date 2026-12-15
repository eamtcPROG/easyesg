import { BoardSection } from '@/features/advisor/board/components/section/board-section';
import { BOARD_MESSAGES } from '@/features/advisor/board/components/shared/board-messages';
import { activateRequestLocale, localizedPageTitle, type LocaleParams } from '@/i18n/page';

/**
 * S-42 — Client board · AD · UC-206, UC-207 · Index (task 118.3, 118.4)
 *
 * Per client the firm may enter, each open period of each entity its grant covers: the due date, the days remaining,
 * the completion and the validation state, the soonest deadline first, exportable as the workbook's seven columns.
 * States (§8.1): ready · partial (a client's read failed, with its retry) · a client with nothing granted (a note, no
 * rows) · empty — first use · empty — filtered · error — permission · error — not a firm · error — entitlement ·
 * error — recoverable · loading — initial (`loading.tsx`).
 *
 * **This file is a shell** (`shell-composes-only`).
 */
type Props = {
  params: LocaleParams;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const generateMetadata = localizedPageTitle(BOARD_MESSAGES);

export default async function ClientBoardPage({ params, searchParams }: Props) {
  await activateRequestLocale(params);
  return <BoardSection searchParams={searchParams} />;
}
