import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BLOCK, CELL_ALIGN, INLINE, type Block, markdownBlocks, markdownInlines } from './article-markdown';

const text = (value: string) => ({ kind: INLINE.TEXT, text: value });

describe('markdownBlocks (S-33; task 77)', () => {
  it('reads paragraphs separated by a blank line, a paragraph’s lines joined', () => {
    expect(markdownBlocks('Prima frază\ncontinuă aici.\n\nA doua.')).toEqual([
      { kind: BLOCK.PARAGRAPH, inlines: [text('Prima frază continuă aici.')] },
      { kind: BLOCK.PARAGRAPH, inlines: [text('A doua.')] },
    ]);
  });

  it('reads a block whose every line opens with a dash as a list', () => {
    expect(markdownBlocks('Două lucruri:\n\n- primul;\n- **al doilea**.')).toEqual([
      { kind: BLOCK.PARAGRAPH, inlines: [text('Două lucruri:')] },
      {
        kind: BLOCK.LIST,
        items: [[text('primul;')], [{ kind: INLINE.STRONG, children: [text('al doilea')] }, text('.')]],
      },
    ]);
  });

  it('keeps a block that only begins with a dash a paragraph', () => {
    expect(markdownBlocks('- un rând\nși continuarea lui')).toEqual([
      { kind: BLOCK.PARAGRAPH, inlines: [text('- un rând și continuarea lui')] },
    ]);
  });
});

describe('markdownBlocks — a table, a quotation and a warning (S-33; task 229)', () => {
  it('reads pipe rows under a delimiter as a table, a column’s delimiter setting its cells’ alignment', () => {
    expect(markdownBlocks('| Factura | kWh |\n| --- | ---: |\n| Clădirea | 184 200 |\n| **Total** | **76 660** |')).toEqual([
      {
        kind: BLOCK.TABLE,
        align: [CELL_ALIGN.START, CELL_ALIGN.END],
        head: [[text('Factura')], [text('kWh')]],
        rows: [
          [[text('Clădirea')], [text('184 200')]],
          [[{ kind: INLINE.STRONG, children: [text('Total')] }], [{ kind: INLINE.STRONG, children: [text('76 660')] }]],
        ],
      },
    ]);
  });

  it('reads a centred column, and a table with a header alone', () => {
    expect(markdownBlocks('| A | B |\n|:---:|---|')).toEqual([
      { kind: BLOCK.TABLE, align: [CELL_ALIGN.CENTER, CELL_ALIGN.START], head: [[text('A')], [text('B')]], rows: [] },
    ]);
  });

  it.each([
    ['no delimiter row', '| A | B |\n| 1 | 2 |'],
    ['a delimiter narrower than the header', '| A | B |\n| --- |'],
    ['a delimiter of fewer than three dashes', '| A |\n| -- |'],
    ['a row wider than the header', '| A |\n| --- |\n| 1 | 2 |'],
  ])('reads rows that are not a table — %s — as the text they are', (_case, body) => {
    expect(markdownBlocks(body)).toEqual([{ kind: BLOCK.PARAGRAPH, inlines: [text(body.split('\n').join(' '))] }]);
  });

  it('reads `> ` lines as a quotation, a bare `>` parting its paragraphs', () => {
    expect(markdownBlocks('Scrieți:\n\n> „Prima frază.\n> continuă.”\n>\n> A doua.')).toEqual([
      { kind: BLOCK.PARAGRAPH, inlines: [text('Scrieți:')] },
      {
        kind: BLOCK.QUOTE,
        blocks: [
          { kind: BLOCK.PARAGRAPH, inlines: [text('„Prima frază. continuă.”')] },
          { kind: BLOCK.PARAGRAPH, inlines: [text('A doua.')] },
        ],
      },
    ]);
  });

  it('reads a quotation opening `[!WARNING]` as a warning, the mark itself not shown', () => {
    expect(markdownBlocks('> [!WARNING]\n> Nu introduceți **zero**.\n>\n> - nici gol')).toEqual([
      {
        kind: BLOCK.WARNING,
        blocks: [
          { kind: BLOCK.PARAGRAPH, inlines: [text('Nu introduceți '), { kind: INLINE.STRONG, children: [text('zero')] }, text('.')] },
          { kind: BLOCK.LIST, items: [[text('nici gol')]] },
        ],
      },
    ]);
  });

  it('keeps any other alert word a quotation, the word read as its text', () => {
    expect(markdownBlocks('> [!NOTE]\n> Ceva.')).toEqual([
      { kind: BLOCK.QUOTE, blocks: [{ kind: BLOCK.PARAGRAPH, inlines: [text('[!NOTE] Ceva.')] }] },
    ]);
  });

  it('keeps a block that only begins with a quotation mark a paragraph', () => {
    expect(markdownBlocks('> citat\nși text')).toEqual([{ kind: BLOCK.PARAGRAPH, inlines: [text('> citat și text')] }]);
  });
});

describe('markdownInlines (S-33; task 77)', () => {
  it('reads strong, emphasis and a link, nested', () => {
    expect(markdownInlines('Citiți **[ghidul](/help/ghid)** acum, *pe scurt*.')).toEqual([
      text('Citiți '),
      {
        kind: INLINE.STRONG,
        children: [{ kind: INLINE.LINK, href: '/help/ghid', external: false, children: [text('ghidul')] }],
      },
      text(' acum, '),
      { kind: INLINE.EMPHASIS, children: [text('pe scurt')] },
      text('.'),
    ]);
  });

  it('opens an https address as one', () => {
    expect(markdownInlines('[EFRAG](https://www.efrag.org/vsme)')).toEqual([
      { kind: INLINE.LINK, href: 'https://www.efrag.org/vsme', external: true, children: [text('EFRAG')] },
    ]);
  });

  it.each([['javascript:alert(1)'], ['//evil.example'], ['/\\evil.example'], ['http://plain.example'], ['mailto:a@b.md']])(
    'shows a link to %s as the characters it is',
    (href) => {
      expect(markdownInlines(`[aici](${href})`)).toEqual([text(`[aici](${href})`)]);
    },
  );

  it('reads an unclosed mark as the characters it is, and HTML as text', () => {
    expect(markdownInlines('5 * 3 și **fără sfârșit')).toEqual([text('5 * 3 și **fără sfârșit')]);
    expect(markdownInlines('<b>nu</b>')).toEqual([text('<b>nu</b>')]);
  });
});

describe('the starter library’s bodies (config/seed; task 229)', () => {
  // `pnpm test` runs from this application's directory, as the api's `readSeedEntries` reads from its own.
  const seed = resolve(process.cwd(), '../../config/seed');
  const bodies = readdirSync(seed)
    .filter((name) => name.startsWith('help-article.') && name.endsWith('.json'))
    .flatMap((name) => {
      const payload = JSON.parse(readFileSync(resolve(seed, name), 'utf8')) as {
        locales: Record<string, { sections: { heading: string; body: string }[] }>;
      };
      return Object.entries(payload.locales).flatMap(([locale, text]) =>
        text.sections.map((section) => ({ where: `${name} (${locale}): ${section.heading}`, body: section.body })),
      );
    });
  const kinds = (blocks: readonly Block[]): Block['kind'][] =>
    blocks.flatMap((block) =>
      block.kind === BLOCK.QUOTE || block.kind === BLOCK.WARNING ? [block.kind, ...kinds(block.blocks)] : [block.kind],
    );

  it('reads every pipe row as a table and every `>` line as a quotation or a warning — none falls back to its marks', () => {
    // A table typed one cell short, or a quotation missing its mark on a line, reads as the characters it is: a
    // paragraph opening with the mark is what that looks like, and it would ship looking like a typo.
    const fallen = bodies.flatMap(({ where, body }) =>
      markdownBlocks(body)
        .filter((block) => block.kind === BLOCK.PARAGRAPH)
        .filter((block) => {
          const [first] = block.inlines;
          return first?.kind === INLINE.TEXT && /^[|>]/u.test(first.text);
        })
        .map(() => where),
    );
    expect(fallen).toEqual([]);
  });

  it('uses each block task 229 adds, so the artboard’s table, warning and quotation are drawn from the store', () => {
    const used = new Set(bodies.flatMap(({ body }) => kinds(markdownBlocks(body))));
    expect([BLOCK.TABLE, BLOCK.WARNING, BLOCK.QUOTE].filter((kind) => !used.has(kind))).toEqual([]);
  });
});
