import type { ReportingEntity } from '@easyesg/contracts';
import { PageHeading } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { PERIODS_FROM, type PeriodsFrom } from '@/lib/periods-from';
import { periodsBack } from '../../tools/periods-back';
import { PeriodsBreadcrumb } from '../shared/periods-breadcrumb';
import { PERIODS_MESSAGES } from '../shared/periods-messages';

/** The arrow's name for each place it returns to — the entity's with its name, the others named as they name themselves. */
const BACK_LABEL = {
  [PERIODS_FROM.ENTITIES]: 'back.entities',
  [PERIODS_FROM.ENTITY]: 'back.entity',
  [PERIODS_FROM.NEW_REPORT]: 'back.newReport',
} as const satisfies Record<PeriodsFrom, string>;

/**
 * S-14's list's heading. **The trail names the entity**, because a period only means anything against one and an
 * organization reporting on three has three of these lists — and the arrow beside the heading **returns to where the
 * reader came from** (§11.5's Back-to-context, project owner, 30 Sep 2026): the list of entities, the entity, or the new
 * report, as the link that opened this page said, and up to the entity when nothing said (`tools/periods-back.ts`).
 *
 * **Both wait on the read, since both name what it answers**, so `entity` is `null` where it was refused or failed and the
 * heading stands alone, as S-13's record's does — over the list's two arms and, with no period to name either, the
 * record's and the create form's.
 */
export async function PeriodsHeading({
  entity,
  from,
}: {
  readonly entity: ReportingEntity | null;
  readonly from: PeriodsFrom | null;
}) {
  const t = await getTranslations(PERIODS_MESSAGES);
  if (entity === null) return <PageHeading linkComponent={Link} title={t('title')} summary={t('lede')} />;

  const back = periodsBack({ entityId: entity.id, from });
  return (
    <PageHeading
      breadcrumb={<PeriodsBreadcrumb entity={entity} linkComponent={Link} />}
      back={{ href: back.href, label: t(BACK_LABEL[back.to], { name: entity.name }) }}
      linkComponent={Link}
      title={t('title')}
      summary={t('lede')}
    />
  );
}
