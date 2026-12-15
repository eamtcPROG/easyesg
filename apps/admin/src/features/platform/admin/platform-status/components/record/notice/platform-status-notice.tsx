import { CALLOUT_INTENT, ExpiringCallout } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { ExpiringRefusal } from '~/realm/components/shared/expiring-refusal';
import {
  PLATFORM_STATUS_NOTICE,
  type PlatformStatusNotice as Notice,
} from '../../../tools/platform-status-save-state';
import { PLATFORM_STATUS_MESSAGES } from '../shared/platform-status-messages';

/**
 * A-24's *success* state, its *conflict* state and its refusals (task 233), above the form. **The conflict is worded
 * here, not by the api**, because what it must say is what the screen now shows: the values in force, reloaded under
 * the notice. **Every arm leaves after a while, or when closed** (`design_spec.md` §8.1), through the reducer's
 * `NOTICE_DISMISSED`.
 */
export function PlatformStatusNotice({
  notice,
  onDismiss,
}: {
  readonly notice: Notice | null;
  readonly onDismiss: () => void;
}) {
  const t = useTranslations(`${PLATFORM_STATUS_MESSAGES}.notice`);
  const tChrome = useTranslations('chrome');
  if (notice === null) return null;

  switch (notice.kind) {
    case PLATFORM_STATUS_NOTICE.DONE:
      return (
        <ExpiringCallout
          intent={CALLOUT_INTENT.SUCCESS}
          title={t('doneTitle')}
          action={null}
          dismissLabel={tChrome('closeMessage')}
          onDismiss={onDismiss}
        >
          {t('doneBody')}
        </ExpiringCallout>
      );
    case PLATFORM_STATUS_NOTICE.CHANGED:
      return (
        <ExpiringCallout
          intent={CALLOUT_INTENT.ATTENTION}
          title={t('changedTitle')}
          action={null}
          dismissLabel={tChrome('closeMessage')}
          onDismiss={onDismiss}
        >
          {t('changedBody')}
        </ExpiringCallout>
      );
    case PLATFORM_STATUS_NOTICE.REFUSED:
      return (
        <ExpiringRefusal
          failure={notice.failure}
          title={t('refusedTitle')}
          fallback={t('refusedBody')}
          onDismiss={onDismiss}
        />
      );
  }
}
