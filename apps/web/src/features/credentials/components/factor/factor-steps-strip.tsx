'use client';

import { Stepper } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { FACTOR_FLOW, FACTOR_STEP, type FactorStepKey, type FactorSteps } from '../../tools/factor-steps';
import { FACTOR_MESSAGES } from '../shared/credentials-messages';

/**
 * Where the reader is in the second factor's flow, across the top of the row it opened in (task 169; §11.5's Stepper
 * since task 289): three steps for turning it on, two for new recovery codes.
 *
 * The step names are this flow's and the drawing is the inventory's, which S-36 takes too — this file turns the one into
 * the other and holds nothing else.
 */
export function FactorStepsStrip({ sequence }: { readonly sequence: FactorSteps }) {
  const t = useTranslations(FACTOR_MESSAGES);
  // A switch over the vocabulary rather than a map of keys: each call names its key literally, which is what types it.
  const stepName = (step: FactorStepKey): string => {
    switch (step) {
      case FACTOR_STEP.CONFIRM:
        return t('stepConfirm');
      case FACTOR_STEP.AUTHENTICATOR:
        return t('stepAuthenticator');
      case FACTOR_STEP.CODES:
        return t('stepCodes');
    }
  };
  const current = sequence.current + 1;

  return (
    <Stepper
      label={sequence.flow === FACTOR_FLOW.ENROLMENT ? t('stepsEnrolment') : t('stepsReissue')}
      steps={sequence.steps.map((step) => ({ key: step, name: stepName(step) }))}
      current={current}
      position={t('stepPosition', { current, total: sequence.steps.length })}
      doneLabel={t('stepDone')}
    />
  );
}
