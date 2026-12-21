'use client';

import { OverflowMenu } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { PERIODS_FROM } from '@/lib/periods-from';
import { entityPeriodsRoute } from '@/lib/routes';
import type { EntityRow } from '../../tools/entities';
import { ENTITIES_MESSAGES } from '../shared/entity-messages';

/**
 * A row's ⋯ on S-13 (19 Oct 2026, project owner: a table's row actions are one menu; `design_spec.md` S-13's row) —
 * named for its entity, holding **its periods** (S-14), which the row has said since 30 Sep 2026 because a reader may
 * not know the periods cell is a link. The record left it for the row's own *Open* (task 288).
 */
export function EntityRowMenu({ row }: { readonly row: EntityRow }) {
  const t = useTranslations(`${ENTITIES_MESSAGES}.rowActions`);
  const router = useRouter();
  return (
    <OverflowMenu
      label={t('menu', { name: row.name })}
      items={[
        {
          key: 'periods',
          label: t('periods'),
          onSelect: () => router.push(entityPeriodsRoute(row.id, PERIODS_FROM.ENTITIES)),
        },
      ]}
    />
  );
}
