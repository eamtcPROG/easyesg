'use client';

import type { CalcFactorSource } from '@easyesg/contracts';
import { OverflowMenu, SAVE_STATE, STATUS_MEANING, StatusChip, type SaveState, type StatusMeaning } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useAutosaveSelector } from '@/features/wizard/components/providers/autosave-context';
import { syncStateOf, writeKey } from '@/features/wizard/tools/autosave-state';
import { LINE_ENTRY } from '../../tools/line-entry';
import type { LineView } from '../../tools/lines';
import { sourceKind } from '../../tools/source-kind';
import { CALCULATOR_MESSAGES } from '../shared/calculator-messages';
import { useCalculatorWords } from '../shared/use-calculator-words';
import styles from '../styles/line-card.module.css';
import { LineName } from './line-name';
import { LineSourceIcon } from './line-source-icon';
import type { LineEntryActions } from './use-line-entry';

/**
 * A line's head (task 291): what it is — the source's icon, the line's name, the source beneath where the name is the
 * reporter's own — which half of B3 it counts toward, and ⋯ with what may be done to the line as a whole.
 *
 * **Whether the line is saved is said here** (§4.10's per-field marker), one marker for the card, because every edit on
 * it is the one write of the line.
 */
export function LineHead({
  line,
  source,
  name,
  readOnly,
  edit,
}: {
  readonly line: LineView;
  readonly source: CalcFactorSource | undefined;
  /** What the card is headed (`line-name.tsx`). */
  readonly name: string;
  readonly readOnly: boolean;
  readonly edit: Pick<LineEntryActions, 'entry' | 'onEntry' | 'onName' | 'onRemove'>;
}) {
  const t = useTranslations(CALCULATOR_MESSAGES);
  const tSync = useTranslations('organization.wizard.field.sync');
  const { sourceName, scopeShortName } = useCalculatorWords();
  // This line's save state, selected (task 244): a commit on another line does not re-render this one.
  const sync = useAutosaveSelector((state) => syncStateOf(state, writeKey({ lineId: line.id })));

  return (
    <div className={styles.head}>
      <LineSourceIcon kind={sourceKind({ sourceKey: line.sourceKey, source })} />
      <div className={styles.identity}>
        {/* Never keyed by the name: a rename would rebuild it and drop the focus it is about to give the pencil. */}
        <LineName name={name} own={line.description ?? ''} readOnly={readOnly} onName={edit.onName} />
        {line.description === null ? null : <p className={styles.source}>{sourceName(line.sourceKey)}</p>}
      </div>
      <div className={styles.marks}>
        {sync === SAVE_STATE.SAVED ? null : <StatusChip meaning={SYNC_MEANING[sync]}>{tSync(SYNC_WORD[sync])}</StatusChip>}
        {line.notAvailableReason === null ? null : (
          <StatusChip meaning={STATUS_MEANING.ATTENTION}>{t('line.noFigure')}</StatusChip>
        )}
        {source === undefined ? null : <span className={styles.scope}>{scopeShortName(source.ghgScope)}</span>}
      </div>
      {readOnly ? null : (
        <div className={styles.menu}>
          <OverflowMenu
            label={t('line.more', { name })}
            items={[
              ...(edit.entry === LINE_ENTRY.REASON
                ? []
                : [{ key: 'reason', label: t('line.notAvailable'), onSelect: () => edit.onEntry(LINE_ENTRY.REASON) }]),
              { key: 'remove', label: t('line.remove'), destructive: true, onSelect: edit.onRemove },
            ]}
          />
        </div>
      )}
    </div>
  );
}

/** How a waiting line's marker paints, as the wizard's fields paint theirs. */
const SYNC_MEANING: Readonly<Record<Exclude<SaveState, typeof SAVE_STATE.SAVED>, StatusMeaning>> = {
  [SAVE_STATE.QUEUED]: STATUS_MEANING.WAITING,
  [SAVE_STATE.SAVING]: STATUS_MEANING.WAITING,
  [SAVE_STATE.FAILED]: STATUS_MEANING.PROBLEM,
};

/** The wizard's own words for the three, read from its namespace so one state has one name on both screens. */
const SYNC_WORD = {
  [SAVE_STATE.QUEUED]: 'queued',
  [SAVE_STATE.SAVING]: 'saving',
  [SAVE_STATE.FAILED]: 'failed',
} as const;
