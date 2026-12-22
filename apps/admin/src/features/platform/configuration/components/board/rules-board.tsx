import type { RuleFamily, RulesSlot } from '@easyesg/contracts';
import { useTranslations } from 'use-intl';
import { ScreenCard, ScreenCardBody } from '~/shared/screen-card';
import { RulesSlotEditor } from '../slot/rules-slot-editor';

/**
 * A-05's open view (tasks 67.8, 294): one rule family — the emission factor sets, the applicability thresholds or the
 * validation rule set — with an editor for each slot in force. The family's consequence is stated above its publication
 * (§5.2 A-05's validation behaviour).
 */
export function RulesBoard({ family, slots }: { readonly family: RuleFamily; readonly slots: readonly RulesSlot[] }) {
  const t = useTranslations(`platform.rules.families.${family}`);
  return (
    <ScreenCard id={`rules-${family}`} title={t('title')} description={t('consequence')}>
      <ScreenCardBody>
        {slots
          .filter((slot) => slot.family === family)
          .map((slot) => (
            <RulesSlotEditor key={`${slot.scope}/${slot.validFrom ?? ''}/${slot.revision}`} slot={slot} />
          ))}
      </ScreenCardBody>
    </ScreenCard>
  );
}
