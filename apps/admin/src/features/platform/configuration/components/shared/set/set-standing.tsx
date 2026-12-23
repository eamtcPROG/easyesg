import type { RuleDraft } from '@easyesg/contracts';
import { STATUS_MEANING, StatusChip } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { DraftedBy } from './drafted-by';
import { SET_MESSAGES } from './set-messages';

/**
 * Which revision of a set the table below is, in its card's heading (task 295; `A-05-thresholds`): the published one, or
 * the draft over it — which says who saved it and when, being anybody's to go on with.
 *
 * In `shared/` beside the card whose heading it is, which the two sets with no windows share.
 */
export function SetStanding({
  scope,
  revision,
  nextRevision,
  draft,
}: {
  readonly scope: string;
  readonly revision: number;
  readonly nextRevision: number;
  readonly draft: RuleDraft | null;
}) {
  const t = useTranslations(SET_MESSAGES);
  return (
    <div className="flex flex-col gap-[var(--space-2)] rounded-[var(--radius-1)] border border-[var(--border-default)] bg-[var(--surface-sunken)] px-[14px] py-[10px] sm:items-end">
      <p className="flex flex-wrap items-center gap-[var(--space-3)]">
        <span className="[font:600_15px/22px_var(--font-text)]">
          {t('name', { scope, revision: draft === null ? revision : nextRevision })}
        </span>
        {draft === null ? (
          <StatusChip meaning={STATUS_MEANING.DONE}>{t('published')}</StatusChip>
        ) : (
          <StatusChip meaning={STATUS_MEANING.ATTENTION}>{t('draft')}</StatusChip>
        )}
      </p>
      <p className="t-caption text-[var(--text-muted)]">{draft === null ? t('always') : <DraftedBy draft={draft} />}</p>
    </div>
  );
}
