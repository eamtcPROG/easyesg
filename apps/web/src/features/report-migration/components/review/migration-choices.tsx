import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { Check, Undo2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { DECISION, type Decision } from '../../tools/migration-decision';
import type { MigrationWords } from '../../tools/migration-words';
import { MIGRATION_MESSAGES } from '../shared/migration-messages';
import styles from '../shared/migration.module.css';
import { MigrationChoice } from './migration-choice';

/**
 * The two decisions as matching cards, each named for the version it leads to and saying what it leaves the report as
 * (task 291). **What going back loses is a line of its own**, where it was the end of a long sentence; it is part of the
 * control's description, so a reader who hears the button hears the loss.
 */
export function MigrationChoices({
  words,
  pending,
  onKeep,
  onPutBack,
}: {
  readonly words: MigrationWords;
  /** The decision being sent, while one is — neither may be made again meanwhile. */
  readonly pending: Decision | null;
  readonly onKeep: () => void;
  /** Asks for the confirmation; it does not put the report back. */
  readonly onPutBack: () => void;
}) {
  const t = useTranslations(MIGRATION_MESSAGES);
  const keepId = useId();
  const putBackId = useId();
  return (
    <div className={styles.block}>
      <h2 className={styles.blockTitle}>{t('decide')}</h2>
      <div className={styles.choices}>
        <MigrationChoice
          icon={<Check />}
          title={t('keep.title', words)}
          aboutId={keepId}
          about={t('keep.about')}
          action={
            <Button
              variant={BUTTON_VARIANT.PRIMARY}
              disabled={pending !== null}
              aria-busy={pending === DECISION.KEEP}
              aria-describedby={keepId}
              onClick={onKeep}
            >
              {t('keep.label')}
            </Button>
          }
        />
        <MigrationChoice
          icon={<Undo2 />}
          title={t('putBack.title', words)}
          aboutId={putBackId}
          about={t('putBack.about')}
          loss={t('putBack.loss')}
          action={
            <Button
              variant={BUTTON_VARIANT.SECONDARY}
              disabled={pending !== null}
              aria-busy={pending === DECISION.PUT_BACK}
              aria-describedby={putBackId}
              onClick={onPutBack}
            >
              {t('putBack.label')}
            </Button>
          }
        />
      </div>
    </div>
  );
}
