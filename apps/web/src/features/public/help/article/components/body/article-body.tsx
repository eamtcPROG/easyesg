import { markdownBlocks } from '../../tools/article-markdown';
import { ArticleBlocks } from './article-blocks';
import styles from './body.module.css';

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
