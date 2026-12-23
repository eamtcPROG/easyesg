import type { RuleFamilySet } from '@easyesg/contracts';
import { STATUS_MEANING, StatusChip } from '@easyesg/ui';
import { useId } from 'react';
import { useTranslations } from 'use-intl';
import { ScreenCard } from '~/shared/screen-card';
import { ScreenCardBody } from '~/shared/screen-card-body';
import { DraftedBy } from '../../shared/set/drafted-by';
import { revisionsByStart } from '../../../tools/factors/factor-revision';
import { factorLabelOf, type FactorHeader } from '../../../tools/factors/factor-sources';
import { FACTOR_MESSAGES } from '../shared/factor-messages';
import { RevisionCard } from './revision-card';
import { RevisionPeriods } from './revision-periods';

/** The draft's card among the published ones, which have numbers. */
export const DRAFT_CARD = 'draft';

/**
 * A factor set's revisions, one of them open below (task 295.2; `A-05-rules`; FR-71) — the draft first, then the
 * published ones, latest periods first. Each says which reporting periods it applies to, which is the question a factor
 * set is chosen by.
 *
 * **A published revision is read and never edited**: a figure already calculated keeps the revision it was calculated by,
 * and correcting one is publishing another over the same periods.
 */
export function RevisionCards({
  set,
  draft,
  chosen,
  onChoose,
}: {
  readonly set: RuleFamilySet;
  /** What is being edited, or `null` where no draft is started. */
  readonly draft: { readonly header: FactorHeader; readonly changes: number; readonly compared: number | null } | null;
  readonly chosen: number | typeof DRAFT_CARD;
  readonly onChoose: (chosen: number | typeof DRAFT_CARD) => void;
}) {
  const t = useTranslations(FACTOR_MESSAGES);
  const group = useId();
  return (
    <ScreenCard id={`factor-revisions-${set.scope}`} title={t('revisions.title', { scope: set.scope })} description={t('revisions.lede')}>
      <ScreenCardBody>
        <div
          role="radiogroup"
          aria-label={t('revisions.choose')}
          className="grid grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-[var(--space-5)]"
        >
          {draft === null ? null : (
            <RevisionCard
              group={group}
              title={t('revisions.name', { revision: set.nextRevision, label: draft.header.label.trim() === '' ? t('revisions.unlabelled') : draft.header.label })}
              chip={<StatusChip meaning={STATUS_MEANING.ATTENTION}>{t(set.draft === null ? 'revisions.unsaved' : 'revisions.draft')}</StatusChip>}
              periods={<RevisionPeriods from={draft.header.validFrom} to={draft.header.validTo} />}
              chosen={chosen === DRAFT_CARD}
              onChoose={() => onChoose(DRAFT_CARD)}
            >
              {t('changes', { count: draft.changes, revision: draft.compared ?? 0 })}
              {set.draft === null ? null : (
                <>
                  {' · '}
                  <DraftedBy draft={set.draft} />
                </>
              )}
            </RevisionCard>
          )}
          {revisionsByStart(set.revisions).map((revision) => (
            <RevisionCard
              key={revision.revision}
              group={group}
              title={t('revisions.name', { revision: revision.revision, label: factorLabelOf(revision.payload) })}
              chip={<StatusChip meaning={STATUS_MEANING.DONE}>{t('revisions.published')}</StatusChip>}
              periods={<RevisionPeriods from={revision.validFrom ?? ''} to={revision.validTo ?? ''} />}
              chosen={chosen === revision.revision}
              onChoose={() => onChoose(revision.revision)}
            >
              {t('revisions.kept')}
            </RevisionCard>
          ))}
        </div>
      </ScreenCardBody>
    </ScreenCard>
  );
}
