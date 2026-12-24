import { useQuery } from '@tanstack/react-query';
import { API_OUTCOME, type OrganizationEntity } from '@easyesg/contracts';
import { STATUS_MEANING, StatusChip, type StatusMeaning } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { RefusalCallout } from '~/realm/components/shared/refusal-callout';
import { organizationEntitiesQuery } from '../../../queries/organization-entities';
import { RecordRow } from './record-row';
import { RecordRows } from './record-rows';

/** An archived entity is an ending, not something to put right. */
const STANDING_MEANING = {
  active: STATUS_MEANING.DONE,
  archived: STATUS_MEANING.INACTIVE,
} as const satisfies Record<OrganizationEntity['status'], StatusMeaning>;

/**
 * The organization's reporting entities, in its record (task 175; `design_spec.md` A-02) — each company it reports
 * for, with the IDNO it holds and whether it is archived. The IDNO is each entity's (FR-16 as amended), and the
 * register's row shows one; this is where support tells apart the company a caller names. **Master data, not content**
 * (FR-77, D-5): no site, boundary or period reaches it, so the boundary callout beside it stays true.
 */
export function OrganizationEntities({ organizationId }: { readonly organizationId: string }) {
  const t = useTranslations('platform.organizations.record.entityList');
  const { data } = useQuery(organizationEntitiesQuery(organizationId));

  let body;
  if (data === undefined) {
    body = <p className="t-body text-[var(--text-muted)]">{t('loading')}</p>;
  } else if (data.status !== API_OUTCOME.Ok) {
    body = <RefusalCallout failure={data} title={t('unavailableTitle')} fallback={t('unavailableBody')} />;
  } else if (data.value.items.length === 0) {
    body = <p className="t-body text-[var(--text-muted)]">{t('none')}</p>;
  } else {
    body = (
      <RecordRows>
        {data.value.items.map((entity) => (
          <RecordRow key={entity.id} name={entity.name}>
            {entity.idno === null ? (
              <span className="text-[var(--text-muted)]">{t('noIdno')}</span>
            ) : (
              <span className="tabular-nums" translate="no">
                {t('idno', { idno: entity.idno })}
              </span>
            )}
            <span>
              <StatusChip meaning={STANDING_MEANING[entity.status]}>{t(`status.${entity.status}`)}</StatusChip>
            </span>
          </RecordRow>
        ))}
      </RecordRows>
    );
  }

  return (
    <section aria-labelledby="organization-entities" className="flex flex-col gap-[var(--space-3)]">
      <h3 id="organization-entities" className="t-label">
        {t('heading')}
      </h3>
      {body}
    </section>
  );
}
