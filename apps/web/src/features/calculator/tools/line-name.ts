import type { LineView } from './lines';

/**
 * What a line is called (task 291): the reporter's own name for it — *Ovens and boiler* — or its source's where they gave
 * none. One answer for the card's heading, the controls named after it and the phone's pager, so a line has one name on
 * the screen whichever part says it.
 */
export const lineName = (input: {
  readonly line: Pick<LineView, 'description' | 'sourceKey'>;
  readonly sourceName: (key: string) => string;
}): string => input.line.description ?? input.sourceName(input.line.sourceKey);
