import { useMutation, useQueryClient } from '@tanstack/react-query';
import { API_OUTCOME, type ApiFailure, type HelpSearchChip } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button, useDismissible } from '@easyesg/ui';
import { useState } from 'react';
import { useFormatter, useTranslations } from 'use-intl';
import { ExpiringRefusal } from '~/realm/components/shared/expiring-refusal';
import { ScreenCard } from '~/shared/screen-card';
import { ScreenCardBody } from '~/shared/screen-card-body';
import { HELP_SEARCHES_QUERY_KEY, removeHelpSearchChip } from '../../../queries/help-searches';
import { HELP_SEARCHES_MESSAGES } from '../shared/help-searches-messages';

/** How many chips S-32 shows in one language at most — the api's bound, said beside the list. */
const CHIPS_MAX = 5;

/**
 * What S-32's *Others searched for* shows in this language (task 232; the task-232 row (4), (5)) — each chip as its
 * readers see it, the recorded words it was chosen from and when, in the order chosen, and *Remove* for an operator who
 * may publish, which takes it off at once. A removal the api refused says so and leaves after a while.
 */
export function ChosenChips({ chips, canRemove }: { readonly chips: readonly HelpSearchChip[]; readonly canRemove: boolean }) {
  const t = useTranslations(`${HELP_SEARCHES_MESSAGES}.chips`);
  const format = useFormatter();
  const queryClient = useQueryClient();
  const [failure, setFailure] = useState<ApiFailure | null>(null);
  const [shownFailure, dismissFailure] = useDismissible(failure);

  const { mutate: remove, isPending, variables: removing } = useMutation({
    mutationFn: removeHelpSearchChip,
    onSuccess: async (outcome) => {
      if (outcome.status !== API_OUTCOME.Ok) setFailure(outcome);
      await queryClient.invalidateQueries({ queryKey: HELP_SEARCHES_QUERY_KEY });
    },
  });

  return (
    <ScreenCard
      id="help-searches-chips"
      title={t('title')}
      description={t('lede', { count: chips.length, max: CHIPS_MAX })}
    >
      <ScreenCardBody>
        {chips.length === 0 ? (
          <p className="t-body text-[var(--text-muted)]">{t('empty')}</p>
        ) : (
          <ul className="flex flex-col gap-[var(--space-2)]">
            {chips.map((chip) => (
              <li
                key={chip.id}
                className="flex flex-wrap items-center justify-between gap-[var(--space-3)] rounded-[var(--radius-2)] border border-[var(--border-default)] p-[var(--space-3)]"
              >
                <div className="flex flex-col gap-[var(--space-1)]">
                  <span className="t-body">{chip.label}</span>
                  <span className="t-caption text-[var(--text-muted)]">
                    {t('from', { words: chip.words, time: format.dateTime(chip.chosenAt, 'stamp') })}
                  </span>
                </div>
                {canRemove ? (
                  <Button
                    type="button"
                    variant={BUTTON_VARIANT.SECONDARY}
                    busy={isPending && removing === chip.id}
                    disabled={isPending && removing !== chip.id}
                    aria-label={t('removeLabel', { label: chip.label })}
                    onClick={() => {
                      setFailure(null);
                      remove(chip.id);
                    }}
                  >
                    {t('remove')}
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {shownFailure === null ? null : (
          <ExpiringRefusal failure={shownFailure} title={t('problemTitle')} fallback={t('problemBody')} onDismiss={dismissFailure} />
        )}
      </ScreenCardBody>
    </ScreenCard>
  );
}
