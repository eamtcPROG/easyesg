import { readProblemDocument } from '@easyesg/contracts';
import { API_OUTCOME, type ApiOutcome } from '@/lib/api-outcome';

/** A workbook's media type, which the api's `…/export` reads answer and nothing else does. */
const WORKBOOK_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const fileNameOf = (input: { readonly disposition: string | null; readonly fallbackName: string }): string =>
  /filename="([^"]+)"/.exec(input.disposition ?? '')?.[1] ?? input.fallbackName;

/**
 * A workbook the api writes on the request, saved by the browser (tasks 118.4, 250.3): S-42's board, S-47's and S-48's.
 * **A fetch, not a link** — S-06's re-download is a link because its file is stored and its refusals are rare, but these
 * are written on the request and may be refused: by an entitlement gate, by a role, or whole where something it covers
 * cannot be read. A link would hand those to the browser's download bar as a JSON file; a fetch reads them and the screen
 * says them.
 *
 * **It answers the outcome and saves on its own**: Ok once the file has been handed to the browser, the api's problem
 * as received, unreachable for anything else — no answer, or an answer that is neither a workbook nor a problem. The
 * path is the token-attaching pass-through's (AD-9), the only way the browser reaches the api; the name is the answer's,
 * `fallbackName` only where it names none.
 */
export async function saveWorkbook(input: {
  readonly path: string;
  readonly fallbackName: string;
  readonly fetch?: typeof fetch;
  /** Hands the file to the browser — an anchor with `download` by default; a spec records what it was given. */
  readonly save?: (file: { readonly blob: Blob; readonly name: string }) => void;
}): Promise<ApiOutcome<null>> {
  const send = input.fetch ?? fetch;
  let response: Response;
  try {
    response = await send(input.path, { credentials: 'same-origin', cache: 'no-store' });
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
  (input.save ?? saveInBrowser)({
    blob,
    name: fileNameOf({ disposition: response.headers.get('content-disposition'), fallbackName: input.fallbackName }),
  });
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
