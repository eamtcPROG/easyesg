import { DISCLOSURE_KIND, isNumberKind, type RuleQuestion } from '@easyesg/contracts';

/** How a question is answered, as a rule sees it (task 295): a threshold and a verification rule each turn on it. */
type Answered = Pick<RuleQuestion, 'kind'>;

const TEXTS: ReadonlySet<RuleQuestion['kind']> = new Set([DISCLOSURE_KIND.TEXT, DISCLOSURE_KIND.TEXT_BLOCK]);

/**
 * A number a rule can compare or add. **A year is not one**: it is stored as text, so a threshold or a range asked of it
 * would be published and never hold.
 */
export const isAnsweredByNumber = ({ kind }: Answered): boolean => kind !== null && isNumberKind(kind);

export const isAnsweredByText = ({ kind }: Answered): boolean => TEXTS.has(kind);

export const isAnsweredByYesOrNo = ({ kind }: Answered): boolean => kind === DISCLOSURE_KIND.BOOLEAN;
