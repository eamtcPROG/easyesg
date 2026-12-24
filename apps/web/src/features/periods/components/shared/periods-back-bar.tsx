import type { NavLinkComponent } from '@easyesg/ui';
import type { ReportingEntity } from '@easyesg/contracts';
import { useTranslations } from 'next-intl';
import { ENTITIES_MESSAGES } from '@/features/entities/components/shared/entity-messages';
import { PERIODS_FROM, type PeriodsFrom } from '@/lib/periods-from';
import { ROUTES, entityPeriodsRoute, entityRoute } from '@/lib/routes';
import { PageBackBar } from '@/shared/page-back-bar';
import { periodsBack } from '../../tools/periods-back';
import { PERIODS_MESSAGES } from './periods-messages';

/** *Back*'s name for each place the list returns to — the entity's with its name, the others as they name themselves. */
const BACK_LABEL = {
  [PERIODS_FROM.ENTITIES]: 'back.entities',
  [PERIODS_FROM.ENTITY]: 'back.entity',
  [PERIODS_FROM.NEW_REPORT]: 'back.newReport',
} as const satisfies Record<PeriodsFrom, string>;

/**
 * S-14's way back — *← Back* and the trail *Reporting entities › OkFlora › Reporting periods*, and on a record *… ›
 * Reporting periods › 2026 period* (UX-139, UX-140). Each step is named as the page it leads to names itself, so a step
 * says where it lands: S-13's heading, the entity, S-14's heading. **The trail names the entity**, because a period only
 * means anything against one and an organization reporting on three has three of these lists.
 *
 * **`record` is the one difference between the two screens.** Without it this is the list, and *Back* returns to where
 * the reader came from — the entities, the entity, or the new report, as the link that opened the page said, and up to
 * the entity when nothing said (§11.5's Back-to-context; `tools/periods-back.ts`). With it the list is a step and *Back*
 * leads one level up to it, carrying `from` on so the list still knows.
 *
 * **Directive-free and not async**, so the list draws it on the server with the plain link and the record inside its
 * client form with the one that asks first — which, with the archived create address, is why it is in `shared/`.
 */
export function PeriodsBackBar({
  entity,
  record,
  from,
  linkComponent,
}: {
  readonly entity: Pick<ReportingEntity, 'id' | 'name'>;
  /** The record's title, when the trail ends at one period rather than at the list. */
  readonly record?: string;
  readonly from: PeriodsFrom | null;
  readonly linkComponent?: NavLinkComponent;
}) {
  const t = useTranslations(PERIODS_MESSAGES);
  const tEntities = useTranslations(ENTITIES_MESSAGES);

  const upToEntity = [
    { href: ROUTES.ENTITIES, label: tEntities('title') },
    { href: entityRoute(entity.id), label: entity.name },
  ];

  if (record === undefined) {
    const back = periodsBack({ entityId: entity.id, from });
    return (
      <PageBackBar
        back={{ href: back.href, label: t(BACK_LABEL[back.to], { name: entity.name }) }}
        trail={upToEntity}
        current={t('title')}
        linkComponent={linkComponent}
      />
    );
  }

  const list = entityPeriodsRoute(entity.id, from);
  return (
    <PageBackBar
      back={{ href: list, label: t('record.back') }}
      trail={[...upToEntity, { href: list, label: t('title') }]}
      current={record}
      linkComponent={linkComponent}
    />
  );
}
