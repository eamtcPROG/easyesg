'use client';

import type { DisclosureField } from '@easyesg/contracts';
import { useFormatter, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { CalculatedFigure } from '@/features/calculator/components/figure/calculated-figure';
import { answerWords } from '../../../tools/answer-words';
import { DRAWN_AS, type DrawnAs } from '../../../tools/drawn-as';
import { draftOf } from '../../../tools/values';
import { WORKED_OUT } from '../../../tools/worked-out';
import { RegisteredAddress } from '../address-search/registered-address';
import { DisclosureControl } from '../controls/disclosure-control';
import { EmissionsTotal } from '../controls/emissions-total';
import { ReadOnlyAnswer } from '../controls/read-only-answer';
import { WorkedOutValue } from '../controls/worked-out-value';
import { FIELD_MESSAGES } from '../shared/step-messages';

/**
 * What stands where a question's answer goes (task 290): the control it is given in, an address's own search among them
 * (task 292), or one of the four things shown when nobody gives it here — the calculator's figure, an emission's total,
 * a figure worked out from the answers beside it, and an answer this reader may not change. Which of them is
 * `tools/drawn-as.ts`'s to say; this draws it.
 */
export function FieldAnswer({
  field,
  as,
  unit,
  figures,
  prior,
  warning,
  readOnly,
  labelledBy,
  describedBy,
  onCommit,
}: {
  readonly field: DisclosureField;
  readonly as: DrawnAs;
  /** The unit in force, in words, or `null` for none — a box nobody types in carries it inside. */
  readonly unit: string | null;
  /** The step's figures as it was read, by the write queue's key — what a sum says it added. */
  readonly figures: ReadonlyMap<string, string | null>;
  /** Last year's figure, which the emission tiles draw beside this year's. */
  readonly prior: string | null;
  /** What a check says of an emission, drawn beneath its figure. */
  readonly warning?: ReactNode;
  readonly readOnly: boolean;
  readonly labelledBy: string;
  readonly describedBy: string;
  readonly onCommit: Parameters<typeof DisclosureControl>[0]['onCommit'];
}) {
  const t = useTranslations(FIELD_MESSAGES);
  const format = useFormatter();

  switch (as) {
    case DRAWN_AS.CALCULATOR_FIGURE:
      return <CalculatedFigure field={field} prior={prior} warning={warning} readOnly={readOnly} />;
    case DRAWN_AS.EMISSIONS_TOTAL:
      return <EmissionsTotal field={field} figures={figures} prior={prior} warning={warning} />;
    case DRAWN_AS.SUM:
      return <WorkedOutValue field={field} as={WORKED_OUT.SUM} unit={unit} figures={figures} />;
    case DRAWN_AS.RATIO:
      return <WorkedOutValue field={field} as={WORKED_OUT.RATIO} unit={unit} figures={figures} />;
    case DRAWN_AS.GIVEN:
      return (
        <ReadOnlyAnswer
          words={answerWords({
            field,
            draft: draftOf(field),
            words: { unnamed: t('unnamed'), yes: t('yes'), no: t('no') },
            format,
          })}
          unit={unit}
        />
      );
    case DRAWN_AS.ADDRESS:
      return <RegisteredAddress field={field} describedBy={describedBy} onCommit={onCommit} />;
    case DRAWN_AS.CONTROL:
      return (
        <DisclosureControl
          field={field}
          labelledBy={labelledBy}
          describedBy={describedBy}
          unit={unit}
          onCommit={onCommit}
        />
      );
  }
}
