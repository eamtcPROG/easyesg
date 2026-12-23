import { useBlocker } from '@tanstack/react-router';
import { ConsequenceDialogue } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { readRulesSearch, rulesViewOf } from '../../../tools/address/rules-search';
import { SET_MESSAGES } from './set-messages';

/**
 * Asked when an operator is leaving a set with something unsaved (task 295) — for another screen, for another of A-05's
 * views, or by closing the page, which the browser asks about in its own words. The table's filter and the revision
 * card are the same page, and change nothing of what is typed.
 *
 * In `shared/` because the factors' board and the card of the other two sets both leave through it.
 */
export function SetLeaveGuard({ unsaved, scope }: { readonly unsaved: boolean; readonly scope: string }) {
  const t = useTranslations(SET_MESSAGES);
  const blocker = useBlocker({
    shouldBlockFn: ({ current, next }) =>
      unsaved &&
      (current.pathname !== next.pathname ||
        rulesViewOf(readRulesSearch({ ...current.search })) !== rulesViewOf(readRulesSearch({ ...next.search }))),
    enableBeforeUnload: () => unsaved,
    withResolver: true,
  });

  return (
    <ConsequenceDialogue
      open={blocker.proceed !== undefined}
      object={t('scope', { scope })}
      title={t('ask.leave.title')}
      consequence={t('ask.leave.consequence')}
      retained={t('ask.leave.retained')}
      confirmLabel={t('ask.leave.confirm')}
      cancelLabel={t('ask.leave.cancel')}
      onConfirm={() => blocker.proceed?.()}
      onCancel={() => blocker.reset?.()}
    />
  );
}
