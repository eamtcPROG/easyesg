'use client';

import { BUTTON_VARIANT, Button, STATUS_MEANING, StatusChip } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import { SECTION_READ } from '../../tools/credentials';
import { CREDENTIALS_SECTION, CREDENTIALS_STAGE, stageSection } from '../../tools/credentials-state';
import { factorSteps } from '../../tools/factor-steps';
import { CredentialRow, rowBodyId } from '../shared/credential-row';
import { FACTOR_MESSAGES } from '../shared/credentials-messages';
import { useCredentials } from '../shared/credentials-context';
import { SectionUnavailable } from '../shared/section-unavailable';
import { FactorExhausted } from './factor-exhausted';
import { FactorStep } from './factor-step';
import { FactorStepsStrip } from './factor-steps-strip';

/**
 * S-28's second factor — UC-193, as a row (task 169; OQ-19 closed): *Two-step verification*, its chip, and *Turn on*;
 * once on, *New recovery codes* and *Turn off*.
 *
 * **Every step is the screen's `stage`, not this component's**, because the codes arrive from a re-issue as well as
 * from enrolment and must look identical, and because one open row across the record is what the reducer guarantees.
 *
 * **While a flow of steps is open the row draws its strip and no trigger** (task 289, as the review drew it): *Cancel*
 * beside each step's button is the way out, a second solid button beside *Continue* would ask which of the two goes on,
 * and the codes are shown once, so nothing but putting them away may close them. Turning the factor off is one
 * confirmation rather than a flow, and keeps its trigger as every other row does. **So focus is handed over**: each
 * step takes it as it appears (`step-heading.tsx`), and the row's heading takes it back when the flow is over, the button
 * that ended it having left with it.
 */
export function FactorRow() {
  const t = useTranslations(FACTOR_MESSAGES);
  const { read, stage, open, dismiss } = useCredentials();
  const id = CREDENTIALS_SECTION.FACTOR;
  const sequence = factorSteps(stage);

  const heading = useRef<HTMLHeadingElement>(null);
  const inFlow = sequence !== null;
  const wasInFlow = useRef(inFlow);
  const atRest = stage.kind === CREDENTIALS_STAGE.IDLE;
  useEffect(() => {
    // Only where the flow ended at rest: opening another row leaves focus on the trigger that opened it.
    if (wasInFlow.current && atRest) heading.current?.focus();
    wasInFlow.current = inFlow;
  }, [inFlow, atRest]);

  if (read.factor.status !== SECTION_READ.READY) {
    return (
      <CredentialRow id={id} heading={t('heading')}>
        <SectionUnavailable />
      </CredentialRow>
    );
  }

  const factor = read.factor.value;
  const isOpen = stageSection(stage) === id;
  // With no codes left the warning carries the re-issue, and a second identical button beside it would ask the reader
  // which to trust (29 Aug 2026) — so the trigger steps aside while the warning stands.
  const exhausted = factor.enrolled && factor.recoveryCodesRemaining === 0;
  const disabling = stage.kind === CREDENTIALS_STAGE.DISABLING_FACTOR;

  return (
    <CredentialRow
      id={id}
      heading={t('heading')}
      headingRef={heading}
      open={isOpen}
      strip={sequence ? <FactorStepsStrip sequence={sequence} /> : undefined}
      status={
        factor.enrolled ? (
          <StatusChip meaning={STATUS_MEANING.DONE}>{t('statusOn')}</StatusChip>
        ) : (
          <StatusChip meaning={STATUS_MEANING.ATTENTION}>{t('statusOff')}</StatusChip>
        )
      }
      description={
        factor.enrolled && !sequence ? t('remaining', { remaining: factor.recoveryCodesRemaining }) : t('description')
      }
      triggers={
        sequence ? null : factor.enrolled ? (
          <>
            {exhausted ? null : (
              <Button
                type="button"
                variant={BUTTON_VARIANT.SECONDARY}
                onClick={() => open({ kind: CREDENTIALS_STAGE.REISSUING_CODES })}
              >
                {t('reissue')}
              </Button>
            )}
            <Button
              type="button"
              variant={BUTTON_VARIANT.SECONDARY}
              aria-expanded={disabling}
              aria-controls={rowBodyId(id)}
              onClick={() => (disabling ? dismiss() : open({ kind: CREDENTIALS_STAGE.DISABLING_FACTOR }))}
            >
              {t('disable')}
            </Button>
          </>
        ) : (
          <Button type="button" onClick={() => open({ kind: CREDENTIALS_STAGE.BEGINNING_ENROLMENT })}>
            {t('enable')}
          </Button>
        )
      }
    >
      {isOpen ? (
        <FactorStep />
      ) : exhausted ? (
        // Zero codes on an enrolled account is a designed state (UC-195) and the one moment it can still be fixed, so
        // it stands in the row at rest, carrying the fix.
        <FactorExhausted onReissue={() => open({ kind: CREDENTIALS_STAGE.REISSUING_CODES })} />
      ) : null}
    </CredentialRow>
  );
}
