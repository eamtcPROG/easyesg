import type { RuleFamily } from '@easyesg/contracts';
import { CALLOUT_INTENT, ExpiringCallout } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { ExpiringRefusal } from '~/realm/components/shared/expiring-refusal';
import { SET_ACT, SET_NOTICE, type SetNotice as Notice } from '../../../tools/editing/set-acts';
import { SET_MESSAGES } from './set-messages';

/**
 * What came of the last act on a set, over the set it was made on (task 295) — the api's own words where it refused.
 *
 * **What is in force says whom it reaches, by family**: a factor set and the thresholds are told to the organizations
 * they reach, and the verification rules to nobody (`architecture.md` §12.5.6's task-295 row (4)).
 *
 * In `shared/` because every family's editor ends an act with it.
 */
export function SetNotice({
  family,
  notice,
  onDismiss,
}: {
  readonly family: RuleFamily;
  readonly notice: Notice | null;
  readonly onDismiss: () => void;
}) {
  const t = useTranslations(SET_MESSAGES);
  const tChrome = useTranslations('chrome');
  if (notice === null) return null;
  if (notice.kind === SET_NOTICE.REFUSED) {
    return (
      <ExpiringRefusal
        failure={notice.failure}
        title={t(`refused.${notice.act}`)}
        fallback={t('refused.body')}
        onDismiss={onDismiss}
      />
    );
  }
  return (
    <ExpiringCallout
      intent={CALLOUT_INTENT.SUCCESS}
      title={t(`done.${notice.act}.title`, { revision: notice.revision })}
      action={null}
      dismissLabel={tChrome('closeMessage')}
      onDismiss={onDismiss}
    >
      {notice.act === SET_ACT.PUBLISH || notice.act === SET_ACT.REVERT
        ? t(`done.${notice.act}.body.${family}`)
        : t(`done.${notice.act}.body`)}
    </ExpiringCallout>
  );
}
