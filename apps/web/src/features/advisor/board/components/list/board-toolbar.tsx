'use client';

import { ListToolbar, Select } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import {
  BOARD_FILTER_ANY,
  BOARD_OVERDUE_FILTERS,
  BOARD_VALIDATION_FILTERS,
  type BoardView,
  type NamedClient,
} from '../../tools/board';
import { BOARD_MESSAGES, BOARD_SHARED_MESSAGES } from '../shared/board-messages';

/**
 * S-42's toolbar (`design_spec.md` S-42): the search, the client, the validation state and the deadline, and at its end
 * *Export to Excel*. **The facets narrow the screen and never the file** — the export is the whole board, every client's open
 * periods, so the workbook is the same document whichever view it was asked from.
 */
export function BoardToolbar({
  search,
  view,
  clients,
  action,
  onViewChangeAction,
}: {
  readonly search: ReactNode;
  readonly view: BoardView;
  /** The clients the board reads, by name — the client facet's options. */
  readonly clients: readonly NamedClient[];
  /** The export's button, whose outcome the list says above itself. */
  readonly action: ReactNode;
  readonly onViewChangeAction: (next: Partial<BoardView>) => void;
}) {
  const t = useTranslations(BOARD_MESSAGES);
  const tWords = useTranslations(BOARD_SHARED_MESSAGES);

  return (
    <ListToolbar
      search={search}
      filters={
        <>
        <Select
          label={t('filter.client')}
          value={view.client}
          onValueChange={(client) => onViewChangeAction({ client })}
          options={[
            { value: BOARD_FILTER_ANY, label: t('filter.anyClient') },
            ...clients.map((client) => ({
              value: client.clientOrganizationId,
              label: client.clientName ?? t('unnamed'),
            })),
          ]}
        />
        <Select
          label={t('filter.validation')}
          value={view.validation}
          onValueChange={(next) => onViewChangeAction({ validation: next as BoardView['validation'] })}
          options={BOARD_VALIDATION_FILTERS.map((option) => ({
            value: option,
            label: option === BOARD_FILTER_ANY ? t('filter.anyValidation') : tWords(`validation.${option}`),
          }))}
        />
        <Select
          label={t('filter.overdue')}
          value={view.overdue}
          onValueChange={(next) => onViewChangeAction({ overdue: next as BoardView['overdue'] })}
          options={BOARD_OVERDUE_FILTERS.map((option) => ({
            value: option,
            label: option === BOARD_FILTER_ANY ? t('filter.anyDeadline') : t('filter.overdueOnly'),
          }))}
        />
        </>
      }
      action={action}
    />
  );
}
