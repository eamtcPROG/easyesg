import type { FieldStanding, HelpArticleField } from '@easyesg/contracts';

/** The field *Apply this to your report* opens, with its label as the article names it and where it stands. */
export interface ApplyField {
  readonly label: string;
  readonly standing: FieldStanding;
}

/**
 * The field S-33's *Apply this to your report* opens (task 235; `architecture.md` §12.5.6's task-235 row (4), the
 * owner's answer): **the first of the article's fields the report leaves unanswered, and otherwise the first** — in the
 * article's own order, among those the report presents. `null` where it presents none, and the card is left out.
 */
export const applyFieldOf = (input: {
  /** The article's fields, in its order, each with its label. */
  readonly fields: readonly HelpArticleField[];
  /** Where the report stands on those it presents, as the api answers. */
  readonly standings: readonly FieldStanding[];
}): ApplyField | null => {
  const byKey = new Map(input.standings.map((standing) => [standing.elementKey, standing]));
  const presented = input.fields.flatMap((field) => {
    const standing = byKey.get(field.key);
    return standing === undefined ? [] : [{ label: field.label, standing }];
  });
  return presented.find((field) => !field.standing.answered) ?? presented[0] ?? null;
};
