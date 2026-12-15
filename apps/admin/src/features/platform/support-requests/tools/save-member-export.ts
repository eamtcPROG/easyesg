import type { MemberExport } from '@easyesg/contracts';

const JSON_TYPE = 'application/json';

/** The file as the person opens it: indented, since the first reader is somebody looking at it. */
export const memberExportText = (made: Pick<MemberExport, 'file'>): string => `${JSON.stringify(made.file, null, 2)}\n`;

/**
 * A member's export, handed to the browser to save under the name the api gave it (task 198). **From the answer, not by a
 * link**, as A-06's CSV is: making it is a write that may be refused, and a link would save the refusal as the file. The
 * bytes exist nowhere else — the platform keeps no copy, and neither does this page once the address is released.
 */
export function saveMemberExport(
  made: Pick<MemberExport, 'fileName' | 'file'>,
  save: (file: { readonly blob: Blob; readonly name: string }) => void = saveInBrowser,
): void {
  save({ blob: new Blob([memberExportText(made)], { type: JSON_TYPE }), name: made.fileName });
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
