/**
 * An article section's body read as the small Markdown subset task 76 publishes (task 77; `architecture.md` §12.5.6's
 * task-76 row (2) and task-77 row (12)) — paragraphs, `- ` lists, `**strong**`, `*emphasis*` and `[a link](/path)`;
 * since task 229 (the task-229 row (3)) a table in GitHub's pipe form, a quotation (`> `) and a warning — a quotation
 * whose first line is `[!WARNING]`, GitHub's alert form.
 * **Read here, with no library**: the subset is the whole of what the store admits, so a parser for all of Markdown
 * would be a dependency rendering syntax nobody may write. **Nothing becomes HTML**: the result is data the article
 * renders as React elements, so a stray `<` is text, and any other syntax reads as the characters it is.
 *
 * **A link goes to a path in this application or an `https:` address**, nothing else — a `javascript:` or a
 * protocol-relative `//` target is not a link, and its text is shown as written.
 */

export const INLINE = {
  TEXT: 'text',
  STRONG: 'strong',
  EMPHASIS: 'emphasis',
  LINK: 'link',
} as const;

export type Inline =
  | { readonly kind: typeof INLINE.TEXT; readonly text: string }
  | { readonly kind: typeof INLINE.STRONG; readonly children: readonly Inline[] }
  | { readonly kind: typeof INLINE.EMPHASIS; readonly children: readonly Inline[] }
  | {
      readonly kind: typeof INLINE.LINK;
      readonly href: string;
      /** An `https:` address, opened as one; otherwise a path in this application, in the reader's language. */
      readonly external: boolean;
      readonly children: readonly Inline[];
    };

export const BLOCK = {
  PARAGRAPH: 'paragraph',
  LIST: 'list',
  TABLE: 'table',
  QUOTE: 'quote',
  WARNING: 'warning',
} as const;

/** How a table's column sets its cells, from its delimiter: `---:` to the end — figures — and `:---:` centred. */
export const CELL_ALIGN = {
  START: 'start',
  CENTER: 'center',
  END: 'end',
} as const;

export type CellAlign = (typeof CELL_ALIGN)[keyof typeof CELL_ALIGN];

export type Block =
  | { readonly kind: typeof BLOCK.PARAGRAPH; readonly inlines: readonly Inline[] }
  | { readonly kind: typeof BLOCK.LIST; readonly items: readonly (readonly Inline[])[] }
  | {
      readonly kind: typeof BLOCK.TABLE;
      readonly align: readonly CellAlign[];
      readonly head: readonly (readonly Inline[])[];
      readonly rows: readonly (readonly (readonly Inline[])[])[];
    }
  | { readonly kind: typeof BLOCK.QUOTE; readonly blocks: readonly Block[] }
  | { readonly kind: typeof BLOCK.WARNING; readonly blocks: readonly Block[] };

const LIST_ITEM = /^\s*-\s+/u;
const QUOTE_LINE = /^\s*>\s?/u;
const WARNING_MARK = /^\[!WARNING\]\s*$/u;
const TABLE_LINE = /^\s*\|.*\|\s*$/u;
const DELIMITER_CELL = /^:?-{3,}:?$/u;

/** A pipe row's cells: the outer pipes dropped, each cell trimmed. */
const cellsOf = (line: string): string[] =>
  line
    .trim()
    .replace(/^\|/u, '')
    .replace(/\|$/u, '')
    .split('|')
    .map((cell) => cell.trim());

const alignOf = (delimiter: string): CellAlign => {
  if (delimiter.startsWith(':') && delimiter.endsWith(':')) return CELL_ALIGN.CENTER;
  return delimiter.endsWith(':') ? CELL_ALIGN.END : CELL_ALIGN.START;
};

/**
 * A table, or `null` where the lines are not one: every line a pipe row, the second its delimiter — a cell of three or
 * more dashes each, as many as the header's — and every row as wide as the header. Not one, it reads as the text it is.
 */
const tableOf = (lines: readonly string[]): Block | null => {
  if (lines.length < 2 || !lines.every((line) => TABLE_LINE.test(line))) return null;
  const [headLine, delimiterLine, ...rowLines] = lines;
  const head = cellsOf(headLine);
  const delimiter = cellsOf(delimiterLine);
  if (delimiter.length !== head.length || !delimiter.every((cell) => DELIMITER_CELL.test(cell))) return null;
  const rows = rowLines.map(cellsOf);
  if (rows.some((row) => row.length !== head.length)) return null;
  return {
    kind: BLOCK.TABLE,
    align: delimiter.map(alignOf),
    head: head.map(markdownInlines),
    rows: rows.map((row) => row.map(markdownInlines)),
  };
};

/** A quotation, or a warning where its first line is `[!WARNING]`; what it holds is read as a body of its own. */
const quotationOf = (lines: readonly string[]): Block => {
  const inner = lines.map((line) => line.replace(QUOTE_LINE, ''));
  const [first, ...rest] = inner;
  return WARNING_MARK.test(first.trim())
    ? { kind: BLOCK.WARNING, blocks: markdownBlocks(rest.join('\n')) }
    : { kind: BLOCK.QUOTE, blocks: markdownBlocks(inner.join('\n')) };
};

/** The body's lines in runs between blank lines — a line holding only `>` keeps its quotation's run whole. */
const chunksOf = (body: string): string[][] => {
  const chunks: string[][] = [];
  let current: string[] = [];
  for (const line of body.split('\n')) {
    if (line.trim() === '') {
      if (current.length > 0) chunks.push(current);
      current = [];
    } else current.push(line);
  }
  if (current.length > 0) chunks.push(current);
  return chunks;
};

/**
 * A body's blocks, separated by a blank line: one whose every line opens `- ` is a list, `> ` a quotation or a warning,
 * and one of pipe rows under a delimiter a table. Inside a quotation a line holding only `>` separates its paragraphs,
 * being blank once its mark is read.
 */
export const markdownBlocks = (body: string): Block[] =>
  chunksOf(body).map((lines): Block => {
    if (lines.every((line) => LIST_ITEM.test(line)))
      return { kind: BLOCK.LIST, items: lines.map((line) => markdownInlines(line.replace(LIST_ITEM, ''))) };
    if (lines.every((line) => QUOTE_LINE.test(line))) return quotationOf(lines);
    return (
      tableOf(lines) ?? { kind: BLOCK.PARAGRAPH, inlines: markdownInlines(lines.map((line) => line.trim()).join(' ')) }
    );
  });

/** A path in this application: `/`, never `//` or `/\`, which a browser reads as another host. */
const APP_PATH = /^\/(?![/\\])/u;
const HTTPS_ADDRESS = /^https:\/\/[^\s]+$/u;

/** Where a link may go: a path in this application or an `https:` address. */
const linkTarget = (href: string): { readonly href: string; readonly external: boolean } | null => {
  if (APP_PATH.test(href)) return { href, external: false };
  if (HTTPS_ADDRESS.test(href)) return { href, external: true };
  return null;
};

/** The subset's inline marks — `**strong**`, `*emphasis*`, `[a link](/path)` — and nothing else is one. */
const MARK = {
  STRONG: '**',
  EMPHASIS: '*',
  LINK_TEXT: '[',
  LINK_TARGET: '](',
  LINK_END: ')',
} as const;

/** A run of text with its inline marks read, left to right; an unclosed mark is the characters it is. */
export const markdownInlines = (text: string): Inline[] => {
  const inlines: Inline[] = [];
  let plain = '';
  const flush = () => {
    if (plain !== '') inlines.push({ kind: INLINE.TEXT, text: plain });
    plain = '';
  };

  let at = 0;
  while (at < text.length) {
    if (text.startsWith(MARK.STRONG, at)) {
      const from = at + MARK.STRONG.length;
      const end = text.indexOf(MARK.STRONG, from);
      if (end > from) {
        flush();
        inlines.push({ kind: INLINE.STRONG, children: markdownInlines(text.slice(from, end)) });
        at = end + MARK.STRONG.length;
        continue;
      }
    } else if (text.startsWith(MARK.EMPHASIS, at)) {
      const from = at + MARK.EMPHASIS.length;
      const end = text.indexOf(MARK.EMPHASIS, from);
      // A closing mark that opens a strong one is not this emphasis's end.
      if (end > from && !text.startsWith(MARK.STRONG, end)) {
        flush();
        inlines.push({ kind: INLINE.EMPHASIS, children: markdownInlines(text.slice(from, end)) });
        at = end + MARK.EMPHASIS.length;
        continue;
      }
    } else if (text.startsWith(MARK.LINK_TEXT, at)) {
      const from = at + MARK.LINK_TEXT.length;
      const close = text.indexOf(MARK.LINK_TARGET, from);
      const href = close === -1 ? -1 : close + MARK.LINK_TARGET.length;
      const end = href === -1 ? -1 : text.indexOf(MARK.LINK_END, href);
      const target = end === -1 ? null : linkTarget(text.slice(href, end));
      if (close > from && target !== null) {
        flush();
        inlines.push({ kind: INLINE.LINK, ...target, children: markdownInlines(text.slice(from, close)) });
        at = end + MARK.LINK_END.length;
        continue;
      }
    }
    plain += text[at];
    at += 1;
  }
  flush();
  return inlines;
};
