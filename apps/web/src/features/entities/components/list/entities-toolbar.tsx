'use client';

import { Button, ListToolbar, Select } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { ENTITY_STANDING_FILTERS, type EntityView } from '../../tools/entities';
import { ENTITIES_MESSAGES } from '../shared/entity-messages';

/**
 * S-13's toolbar (§4.6; task 288): the search, the standing facet, and *add an entity* at the row's end (project owner,
 * 28 Sep 2026). The action sits with the list it adds to, and only once the list has been read: a refused or failed
 * read draws neither.
 *
 * **A link, not a button**: the create form is an address of its own (UX-4), so the action is a navigation.
 */
export function EntitiesToolbar({
  search,
  standing,
  onStandingChangeAction,
}: {
  /** The list's search form. */
  readonly search: ReactNode;
  readonly standing: EntityView['standing'];
  readonly onStandingChangeAction: (standing: EntityView['standing']) => void;
}) {
  const t = useTranslations(ENTITIES_MESSAGES);

  return (
    <ListToolbar
      search={search}
      filters={
        <Select
          label={t('filter.standing')}
          value={standing}
          onValueChange={(next) => onStandingChangeAction(next as EntityView['standing'])}
          options={ENTITY_STANDING_FILTERS.map((option) => ({
            value: option,
            label: t(`filter.options.${option}`),
          }))}
        />
      }
      action={
        <Button asChild>
          <Link href={ROUTES.ENTITY_NEW}>{t('add')}</Link>
        </Button>
      }
    />
  );
}
