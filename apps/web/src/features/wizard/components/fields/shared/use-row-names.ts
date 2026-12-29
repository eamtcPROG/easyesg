'use client';

import type { DisclosureAxis, DisclosureOption } from '@easyesg/contracts';
import { useTranslations } from 'next-intl';
import { useCallback, useMemo } from 'react';
import { memberOf, rowKey, type ListRow } from '../../../tools/list-row';
import type { RowPlace } from '../../../tools/list-rows';
import { memberName } from '../../../tools/member-name';
import type { RowName } from '../../../tools/row-name';
import { STEP_ENTRY } from '../../../tools/step-layout';
import { TYPED_AXIS } from '../../../tools/typed-axis';
import { groupLegend } from './group-legend';
import { FIELD_MESSAGES, GROUP_MESSAGES } from './step-messages';

/** Names a row; `given` is what the report calls a numbered one beside its number (`tools/row-name.ts`). */
export type NameRow = (input: { readonly row: ListRow; readonly given: string | null }) => RowName;

/**
 * What a step's lists and their rows are called. In `shared/`, being read by the section for every legend, and by a row's
 * foot and the question it asks (task 313), so what is about to be removed is named as its card is.
 *
 * **Never the axis key or a member's, which are XBRL names**: an axis is called by its own domain where EFRAG publishes
 * a name (B4's *Tipul de poluant*), by this app where it does not — the waste axis's is the workbook's column header —
 * and by a neutral word otherwise.
 */
export function useRowNames({
  axes,
  places,
}: {
  readonly axes: readonly DisclosureAxis[];
  readonly places: ReadonlyMap<string, RowPlace>;
}): { readonly nameAxis: (axis: string) => string; readonly nameRow: NameRow } {
  const t = useTranslations(GROUP_MESSAGES);
  const tField = useTranslations(FIELD_MESSAGES);

  // Each list's members by value, built once for the step (convention review, 8 Sep 2026): a `find` per row is a scan of
  // 842 waste entries each time.
  const domains = useMemo(
    () =>
      new Map(
        axes.map((axis) => [
          axis.key,
          { label: axis.label, lang: axis.memberLanguage, members: membersByValue(axis.members) },
        ]),
      ),
    [axes],
  );

  const nameAxis = useCallback(
    (axis: string): string => {
      // Literal keys, so a missing word is a compile error rather than a blank.
      const worded: Readonly<Record<string, string>> = {
        [TYPED_AXIS.SITE]: t('names.IdentifierOfSiteTypedAxis'),
        [TYPED_AXIS.SUBSIDIARY]: t('names.IdentifierOfSubsidiaryTypedAxis'),
        [TYPED_AXIS.MATERIAL]: t('names.IdentifierOfMaterialTypedAxis'),
        [CLASSIFICATION_AXIS.WASTE]: t('names.TypeOfWasteAxis'),
        [CLASSIFICATION_AXIS.COUNTRY]: t('names.CountryOfEmploymentContractAxis'),
      };
      return domains.get(axis)?.label ?? worded[axis] ?? t('fallbackName');
    },
    [domains, t],
  );

  const nameRow = useCallback<NameRow>(
    ({ row, given }) => {
      const name = nameAxis(row.axis);
      if (row.kind === STEP_ENTRY.GROUP) {
        return { text: groupLegend(t, { name, position: places.get(rowKey(row))?.position ?? 1, given }), lang: null };
      }
      const member = memberOf(row);
      if (member === '') return { text: t('unassignedRow', { name }), lang: null };
      const domain = domains.get(row.axis);
      return { text: memberName(domain?.members.get(member), tField('unnamed')), lang: domain?.lang ?? null };
    },
    [nameAxis, places, domains, t, tField],
  );

  return { nameAxis, nameRow };
}

const membersByValue = (members: readonly DisclosureOption[]): ReadonlyMap<string, DisclosureOption> =>
  new Map(members.map((member) => [member.value, member]));

/**
 * The classification axes this product has to name itself — the ones EFRAG's package words nowhere. EFRAG's axis keys,
 * used as **message keys** and never rendered.
 */
const CLASSIFICATION_AXIS = {
  WASTE: 'TypeOfWasteAxis',
  COUNTRY: 'CountryOfEmploymentContractAxis',
} as const;
