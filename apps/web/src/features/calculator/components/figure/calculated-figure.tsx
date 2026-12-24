'use client';

import { DISCLOSURE_ORIGIN, type DisclosureField } from '@easyesg/contracts';
import { Button, BUTTON_VARIANT, FigureTile, TextLink } from '@easyesg/ui';
import { ArrowRight, MessageSquare, Pencil } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { onDemandPart } from '@/client/on-demand/on-demand-part';
import { useAutosaveSelector } from '@/features/wizard/components/providers/autosave-context';
import { useStepFigures } from '@/features/wizard/components/providers/step-figures-context';
import { StepLink } from '@/features/wizard/components/shared/step-link';
import { CONNECTION } from '@/features/wizard/tools/autosave-state';
import { formatFigure } from '@/lib/figure-format';
import { reportCalculatorRoute } from '@/lib/routes';
import { FormOnDemand } from '@/shared/form-on-demand';
import { FIGURE_FORM, type FigureForm } from '../../tools/figure-form';
import { FIGURE_UNIT } from '../../tools/figure-unit';
import { explainFigureAction, overrideFigureAction, restoreFigureAction } from '../../actions/actions';
import { CALCULATOR_MESSAGES } from '../shared/calculator-messages';
import { REFUSAL_ABOUT } from '../../tools/refusal-about';
import { RequestRefusal } from '../shared/request-refusal';
import { useCalculatorWords } from '../shared/use-calculator-words';
import { useLastYear } from '../shared/use-last-year';
import styles from '../styles/calculator.module.css';
import { useFigureAction } from './use-figure-action';

/** The two forms, fetched when one is first opened (task 276.1). */
const figureForms = onDemandPart(() => import('./figure-forms'));

/**
 * A B3 scope a calculator run wrote, on S-07 (task 39.3; UC-34, FR-36, UX-43; the artboard's 8.1 *after* and 8.5):
 * the figure, rounded once to its unit's places, and UC-34's three acts — **replace it** with the reporter's tonnes and a
 * reason, **explain it** with a note, or, once replaced, **put the computed figure back** in one action.
 *
 * **A replaced figure is never shown alone** (UX-43): the substitute, the computed figure it superseded — the latest
 * run's stored result, read beside the step — the reason, and since task 39.4 the person who made it (FR-36), together. A computed figure keeps its note through a
 * re-run; a later run replaces a substitute, its reason going with it (§12.5.6's task-38.4 row (4)).
 *
 * **Direct requests, and they need a connection** (§12.5.6's task-39 row (2)): offline, the acts are withheld with the
 * reason said. Which form is open is one value nothing else moves with — one `useState`.
 *
 * **The forms are fetched when one is opened** (task 276.1; §12.5.6's task-276 row (1)), so no step loads the form
 * library for a press it may never get; the acts need a connection already. Where they cannot be fetched the control
 * says so, with the way back to the acts beneath.
 */
export function CalculatedFigure({
  field,
  prior,
  warning,
  readOnly,
}: {
  readonly field: DisclosureField;
  /** Last year's figure for the same emission, or `null` for none (FR-46). */
  readonly prior: string | null;
  /** What a check says of the figure, drawn beneath it — `undefined` while none does. */
  readonly warning?: ReactNode;
  readonly readOnly: boolean;
}) {
  const t = useTranslations(`${CALCULATOR_MESSAGES}.figure`);
  const tOverride = useTranslations(`${CALCULATOR_MESSAGES}.override`);
  const tMeasure = useTranslations(CALCULATOR_MESSAGES);
  const format = useFormatter();
  const { unitName } = useCalculatorWords();
  const { reportId, precision, calculator } = useStepFigures();
  const lastYear = useLastYear();
  const { run, pending, failure } = useFigureAction();
  const [open, setOpen] = useState<FigureForm | null>(null);

  const figure = (value: string) => formatFigure({ value, places: precision[FIGURE_UNIT.TONNES], format });
  const tonnes = (value: string) => tMeasure('measure', { value: figure(value), unit: unitName(FIGURE_UNIT.TONNES) });
  const overridden = field.origin === DISCLOSURE_ORIGIN.OVERRIDDEN;
  // Who replaced it (task 39.4; FR-36), named as the account reads now — nothing where the account is gone.
  const overrider = field.overriddenBy?.name ?? null;
  const latest = calculator?.latestRun ?? null;
  const computed = latest?.results.find((result) => result.elementKey === field.elementKey)?.tonnesCo2e ?? null;
  // Selected (task 244): the figure re-renders when the connection changes, not on every commit on the step.
  const offline = useAutosaveSelector((state) => state.connection === CONNECTION.OFFLINE);
  const target = { reportId, elementKey: field.elementKey };
  const close = () => setOpen(null);

  return (
    <div className={styles.calculated}>
      <FigureTile
        label={null}
        {...(field.valueNumeric === null
          ? { empty: t('none') }
          : { figure: figure(field.valueNumeric), unit: unitName(FIGURE_UNIT.TONNES) })}
        origin={overridden ? replacedWords() : sourceWords()}
        comparison={lastYear({ current: field.valueNumeric, prior, tonnes })}
        warning={warning}
      />
      {/* What the reader wrote beside the figure: why it was replaced (UX-43), or a note on the computed one. */}
      {field.explanation === null ? null : (
        <p className={styles.calculatedReason}>
          <span className={styles.noFigure}>{overridden ? t('reason') : t('noteLabel')}</span> {field.explanation}
        </p>
      )}

      <span className={styles.how}>
        <TextLink asChild>
          <StepLink href={reportCalculatorRoute({ reportId })}>{t('how')}</StepLink>
        </TextLink>
        <ArrowRight aria-hidden="true" />
      </span>

      {readOnly ? null : open !== null ? (
        <FormOnDemand
          part={figureForms}
          whereUnavailable={
            <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={close}>
              {t('cancel')}
            </Button>
          }
        >
          {({ FigureForms }) => (
            <FigureForms
              open={open}
              field={field}
              pending={pending}
              onOverride={(override) =>
                run(
                  () =>
                    overrideFigureAction({
                      ...target,
                      valueNumeric: override.tonnesCo2e,
                      explanation: override.explanation,
                    }),
                  close,
                )
              }
              onExplain={(explanation) => run(() => explainFigureAction({ ...target, explanation }), close)}
              onCancel={close}
            />
          )}
        </FormOnDemand>
      ) : (
        <div className={styles.lineActions}>
          {overridden ? (
            <Button
              variant={BUTTON_VARIANT.SECONDARY}
              busy={pending}
              disabled={offline}
              onClick={() => run(() => restoreFigureAction(target))}
            >
              {t('restore')}
            </Button>
          ) : null}
          <Button variant={BUTTON_VARIANT.SECONDARY} disabled={offline} onClick={() => setOpen(FIGURE_FORM.OVERRIDE)}>
            <Pencil aria-hidden="true" />
            {overridden ? t('change') : t('replace')}
          </Button>
          {overridden ? null : (
            <Button variant={BUTTON_VARIANT.SECONDARY} disabled={offline} onClick={() => setOpen(FIGURE_FORM.EXPLAIN)}>
              <MessageSquare aria-hidden="true" />
              {field.explanation === null ? t('explain') : t('changeNote')}
            </Button>
          )}
        </div>
      )}
      {offline && !readOnly ? <p className={styles.calculatedNote}>{t('offline')}</p> : null}
      {failure === null ? null : <RequestRefusal failure={failure} about={REFUSAL_ABOUT.FIGURE} />}
    </div>
  );

  /** *Worked out from your bills · factor set 2026.1, on 16 December 2026* — nothing before the run is read. */
  function sourceWords(): string | undefined {
    return latest === null
      ? undefined
      : t('from', {
          label: latest.factorSet.label ?? t('unknownSet'),
          date: format.dateTime(new Date(latest.recordedAt), 'long'),
        });
  }

  /** The computed figure the reader's own replaced, and whose it is (UX-43; FR-36). */
  function replacedWords(): ReactNode {
    return (
      <>
        <span className={styles.originLine}>
          {t('superseded', { figure: computed === null ? t('none') : tonnes(computed) })}
        </span>
        {overrider === null ? null : <span className={styles.originLine}>{tOverride('by', { name: overrider })}</span>}
      </>
    );
  }
}
