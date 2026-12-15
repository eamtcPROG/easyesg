'use client';

import { DISCLOSURE_ORIGIN, type DisclosureField } from '@easyesg/contracts';
import { useTranslations } from 'next-intl';
import { FIGURE_FORM, type FigureForm } from '../../tools/figure-form';
import { CALCULATOR_MESSAGES } from '../shared/calculator-messages';
import { FigureOverrideForm } from '../shared/figure-override-form';
import { FigureExplainForm } from './figure-explain-form';

/**
 * UC-34's two forms on a B3 figure, whichever is open (task 39.3) — **the module the control fetches when one is
 * opened** (task 276.1): the two share the form library and nothing on the step draws either before a press, so they
 * are one file to fetch. Import it statically and the library is back in every step's first load, which
 * `src/test/first-load.spec.ts` refuses.
 */
export function FigureForms({
  open,
  field,
  pending,
  onOverride,
  onExplain,
  onCancel,
}: {
  readonly open: FigureForm;
  readonly field: DisclosureField;
  readonly pending: boolean;
  readonly onOverride: (override: { readonly tonnesCo2e: string; readonly explanation: string }) => void;
  readonly onExplain: (explanation: string | null) => void;
  readonly onCancel: () => void;
}) {
  const t = useTranslations(`${CALCULATOR_MESSAGES}.figure`);
  const tOverride = useTranslations(`${CALCULATOR_MESSAGES}.override`);

  if (open === FIGURE_FORM.EXPLAIN) {
    return <FigureExplainForm initial={field.explanation} pending={pending} onSubmit={onExplain} onCancel={onCancel} />;
  }
  const overridden = field.origin === DISCLOSURE_ORIGIN.OVERRIDDEN;
  return (
    <FigureOverrideForm
      initial={overridden ? { tonnes: field.valueNumeric ?? '', reason: field.explanation ?? '' } : null}
      pending={pending}
      cancelLabel={overridden ? t('cancel') : tOverride('keep')}
      onSubmit={onOverride}
      onCancel={onCancel}
    />
  );
}
