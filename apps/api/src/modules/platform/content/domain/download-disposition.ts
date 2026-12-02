/** Characters a saved file's name may not hold on the systems a reader saves to, beside the control characters. */
const UNSAFE = '\\/:*?"<>|';
const FIRST_PRINTABLE = 0x20;

/** A title with every character a file name may not hold replaced by a space. */
const safeStem = (title: string): string =>
  [...title].map((character) => (character.charCodeAt(0) < FIRST_PRINTABLE || UNSAFE.includes(character) ? ' ' : character)).join('');

/**
 * How a download is saved (task 234; `architecture.md` §12.5.6's task-234 row (3)): as an attachment named by its title
 * and its format's extension (RFC 6266) — the title itself in UTF-8 (RFC 8187), since two of the three languages are not
 * ASCII, and an ASCII fallback for older clients, **the download's key where the title has no ASCII letters left**, so a
 * Russian title never falls back to a bare `.pdf`.
 */
export function downloadDisposition(input: {
  readonly key: string;
  readonly title: string;
  readonly extension: string;
}): string {
  const stem = safeStem(input.title).replace(/\s+/gu, ' ').trim();
  const name = `${stem}.${input.extension}`;
  const asciiStem = stem
    .normalize('NFKD')
    .replace(/[^\x20-\x7e]/gu, '')
    .replace(/\s+/gu, ' ')
    .trim();
  const ascii = `${/[A-Za-z]/u.test(asciiStem) ? asciiStem : input.key}.${input.extension}`;
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}
