import { readProblemDocument } from '@easyesg/contracts';
import { API_OUTCOME, type ApiOutcome } from '@/lib/api-outcome';

/** S-42's workbook through the token-attaching pass-through (AD-9), the only way the browser reaches the api. */
export const BOARD_EXPORT_PATH = '/api/v1/advisor/board/export';

/** The file's media type, which `GET /advisor/board/export` answers and nothing else does. */
const WORKBOOK_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** The name the file saves under where the answer names none — the api's own, so the two cannot differ in practice. */
const FALLBACK_NAME = 'easyesg-client-board.xlsx';

const fileNameOf = (disposition: string | null): string =>
  /filename="([^"]+)"/.exec(disposition ?? '')?.[1] ?? FALLBACK_NAME;

/**
 * S-42's export (task 118.4; FR-201): the board as a workbook, saved by the browser. **A fetch, not a link** — S-06's
 * re-download is a link because its file is stored and its refusals are rare, but this one is written on the request
 * and may be refused: by the entitlement gate (403 `entitlement-not-granted`), or as a whole where a client cannot be
 * read, since a board missing a client must not be filed as complete. A link would hand those to the browser's download
 * bar as a JSON file; a fetch reads them and the screen says them.
 *
 * **It answers the outcome and saves on its own**: Ok once the file has been handed to the browser, the api's problem
 * as received, unreachable for anything else — no answer, or an answer that is neither the workbook nor a problem.
 */
export async function saveBoard(input: {
  readonly fetch?: typeof fetch;
  /** Hands the file to the browser — an anchor with `download` by default; a spec records what it was given. */
  readonly save?: (file: { readonly blob: Blob; readonly name: string }) => void;
} = {}): Promise<ApiOutcome<null>> {
  const send = input.fetch ?? fetch;
  let response: Response;
  try {
    response = await send(BOARD_EXPORT_PATH, { credentials: 'same-origin', cache: 'no-store' });
  } catch {
    return { status: API_OUTCOME.Unreachable };
  }

  if (!response.ok) {
    const parsed: unknown = await response.json().catch(() => null);
    return parsed === null
      ? { status: API_OUTCOME.Unreachable }
      : { status: API_OUTCOME.Problem, problem: readProblemDocument(parsed, response.status) };
  }
  if (response.headers.get('content-type')?.startsWith(WORKBOOK_TYPE) !== true) return { status: API_OUTCOME.Unreachable };

  const blob = await response.blob();
  (input.save ?? saveInBrowser)({ blob, name: fileNameOf(response.headers.get('content-disposition')) });
  return { status: API_OUTCOME.Ok, value: null, messages: [] };
}

function saveInBrowser(file: { readonly blob: Blob; readonly name: string }): void {
  const address = URL.createObjectURL(file.blob);
  const link = document.createElement('a');
  link.href = address;
  link.download = file.name;
  link.click();
  // The click has started the download by now; the address is no longer needed.
  URL.revokeObjectURL(address);
}
