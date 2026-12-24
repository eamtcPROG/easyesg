import type { RuleRevision } from '@easyesg/contracts';
import { useFormatter, useTranslations } from 'use-intl';
import { instantOfLegalDay } from '~/i18n/legal-day';
import { WINDOW_EFFECT, windowEffect } from '../../../tools/factors/factor-revision';
import type { FactorHeader } from '../../../tools/factors/factor-sources';
import { FACTOR_MESSAGES } from '../shared/factor-messages';

/**
 * What publishing the draft does to the revisions in force, read before it is published (task 295.2; `architecture.md`
 * §12.5.6's task-295 row (4)) — nothing where it joins them. **A revision with an end that ends one without is said to
 * leave the periods after it with no factors**: those organizations could calculate before it and cannot after.
 */
export function WindowEffectWords({
  revisions,
  header,
}: {
  readonly revisions: readonly RuleRevision[];
  readonly header: FactorHeader;
}) {
  const t = useTranslations(`${FACTOR_MESSAGES}.window`);
  const format = useFormatter();
  const effect = windowEffect({ revisions, window: header });
  if (effect.kind === WINDOW_EFFECT.JOINS) return null;
  const said = t(effect.kind, { revision: effect.revision });
  if (effect.kind !== WINDOW_EFFECT.ENDS || effect.uncoveredFrom === null) return said;
  const from = format.dateTime(instantOfLegalDay({ date: effect.uncoveredFrom }), 'long');
  return `${said} ${t('uncovered', { from })}`;
}
