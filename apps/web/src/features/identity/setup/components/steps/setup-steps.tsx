import { Stepper } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { SETUP_STEP, SETUP_STEP_COUNT, SETUP_STEP_POSITION } from '../../tools/setup-step';
import { SETUP_MESSAGES } from '../shared/setup-messages';

/**
 * S-36's two steps, across the top of the card the current one is in (task 287; `design_spec.md` S-36): *Password*, then
 * *Name and language*, the first ticked once it is done.
 *
 * The password step's name is its field's own label, and the list's is the screen's title, so the strip adds one word
 * for a step and one for *done* rather than a second naming of either.
 *
 * In `steps/` with its two readers: both of the screen's forms head their card with it, and nothing else does.
 */
export function SetupSteps({ step }: { readonly step: keyof typeof SETUP_STEP_POSITION }) {
  const t = useTranslations(SETUP_MESSAGES);
  const current = SETUP_STEP_POSITION[step];

  return (
    <Stepper
      label={t('title')}
      steps={[
        { key: SETUP_STEP.PASSWORD, name: t('passwordLabel') },
        { key: SETUP_STEP.PROFILE, name: t('stepProfile') },
      ]}
      current={current}
      position={t('stepPosition', { current, total: SETUP_STEP_COUNT })}
      doneLabel={t('stepDone')}
    />
  );
}
