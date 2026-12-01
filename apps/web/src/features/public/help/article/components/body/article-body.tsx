import { BLOCK, CELL_ALIGN, type Block, type CellAlign, markdownBlocks } from '../../tools/article-markdown';
import styles from './body.module.css';
import { ArticleInlines } from './article-inlines';

/** A column's alignment as its cells' class — figures to the end, in the mono face the artboard sets them in. */
const ALIGN_CLASS: Readonly<Record<CellAlign, string | undefined>> = {
  [CELL_ALIGN.START]: undefined,
  [CELL_ALIGN.CENTER]: styles.cellCenter,
  [CELL_ALIGN.END]: styles.cellEnd,
};

/**
 * A section's body as its blocks (tasks 77, 229) — paragraphs and lists; a table, its header row as column headers; a
 * quotation; and a warning, **named by its word as well as its colour** (UX-102), the page's word handed down as the
 * section's *Show* is. A quotation and a warning hold blocks of their own, drawn the same way.
 */
export function ArticleBody({ body, warning }: { readonly body: string; readonly warning: string }) {
  return (
    <div className={styles.body}>
      <ArticleBlocks blocks={markdownBlocks(body)} warning={warning} />
    </div>
  );
}

function ArticleBlocks({ blocks, warning }: { readonly blocks: readonly Block[]; readonly warning: string }) {
  return blocks.map((block, index) => {
    switch (block.kind) {
      case BLOCK.LIST:
        return (
          <ul key={index} className={styles.list}>
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex}>
                <ArticleInlines inlines={item} />
              </li>
            ))}
          </ul>
        );
      case BLOCK.TABLE:
        return (
          <table key={index} className={styles.table}>
            <thead>
              <tr>
                {block.head.map((cell, cellIndex) => (
                  <th key={cellIndex} scope="col" className={ALIGN_CLASS[block.align[cellIndex]]}>
                    <ArticleInlines inlines={cell} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, cellIndex) => (
                    <td key={cellIndex} className={ALIGN_CLASS[block.align[cellIndex]]}>
                      <ArticleInlines inlines={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        );
      case BLOCK.QUOTE:
        return (
          <blockquote key={index} className={styles.quote}>
            <ArticleBlocks blocks={block.blocks} warning={warning} />
          </blockquote>
        );
      case BLOCK.WARNING:
        return (
          <div key={index} className={styles.warning}>
            <p className={styles.warningWord}>{warning}</p>
            <ArticleBlocks blocks={block.blocks} warning={warning} />
          </div>
        );
      case BLOCK.PARAGRAPH:
        return (
          <p key={index}>
            <ArticleInlines inlines={block.inlines} />
          </p>
        );
    }
  });
}
