/** Characters a saved file's name may not hold on the systems a reader saves to, beside the control characters. */
const UNSAFE = '\\/:*?"<>|';
const FIRST_PRINTABLE = 0x20;

/**
 * How support saves a request's file from its link (task 237): as an attachment under the name the reader gave it
 * (RFC 6266), in UTF-8 (RFC 8187), with an ASCII fallback for older clients — the name with its accents folded, or
 * `attachment` and the kind's extension where nothing readable is left, so a Cyrillic name never falls back to a bare
 * extension. Characters no file system takes are replaced by a space.
 */
export function attachmentDisposition(input: { readonly name: string; readonly extension: string }): string {
  const name = [...input.name]
    .map((character) => (character.charCodeAt(0) < FIRST_PRINTABLE || UNSAFE.includes(character) ? ' ' : character))
    .join('')
    .replace(/\s+/gu, ' ')
    .trim();
  const ascii = name
    .normalize('NFKD')
    .replace(/[^\x20-\x7e]/gu, '')
    .replace(/\s+/gu, ' ')
    .trim();
  const fallback = /[A-Za-z0-9]/u.test(ascii.replace(/\.[^.]*$/u, '')) ? ascii : `attachment.${input.extension}`;
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}
