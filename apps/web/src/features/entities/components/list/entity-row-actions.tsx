'use client';

import { Button, BUTTON_VARIANT, RowActions } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { entityRoute } from '@/lib/routes';
import type { EntityRow } from '../../tools/entities';
import { ENTITIES_MESSAGES } from '../shared/entity-messages';
import { EntityRowMenu } from './entity-row-menu';

/**
 * What a row of S-13 ends in (task 288) — *Open*, to the entity's record, and the ⋯ beside it. One word for an active
 * entity and an archived one alike: what the record then allows is the record's to say (FR-20).
 *
 * Named for its row, so a screen reader's list of links tells ten *Open*s apart.
 */
export function EntityRowActions({ row }: { readonly row: EntityRow }) {
  const t = useTranslations(`${ENTITIES_MESSAGES}.rowActions`);

  return (
    <RowActions menu={<EntityRowMenu row={row} />}>
      <Button asChild variant={BUTTON_VARIANT.SECONDARY}>
        <Link href={entityRoute(row.id)} aria-label={t('openNamed', { name: row.name })}>
          {t('open')}
        </Link>
      </Button>
    </RowActions>
  );
}
