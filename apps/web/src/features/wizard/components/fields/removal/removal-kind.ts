import { TYPED_AXIS } from '../../../tools/typed-axis';

/** Which of the removal's wordings a list takes: its rows by their own noun where this app has one, *a row* otherwise. */
export const REMOVAL_KIND = {
  SITE: 'site',
  SUBSIDIARY: 'subsidiary',
  MATERIAL: 'material',
  ROW: 'row',
} as const;

export type RemovalKind = (typeof REMOVAL_KIND)[keyof typeof REMOVAL_KIND];

const KIND_OF_AXIS: Readonly<Record<string, RemovalKind>> = {
  [TYPED_AXIS.SITE]: REMOVAL_KIND.SITE,
  [TYPED_AXIS.SUBSIDIARY]: REMOVAL_KIND.SUBSIDIARY,
  [TYPED_AXIS.MATERIAL]: REMOVAL_KIND.MATERIAL,
};

export const removalKindOf = (axis: string): RemovalKind => KIND_OF_AXIS[axis] ?? REMOVAL_KIND.ROW;

/**
 * Whether the list's rows came from the company's own record, which a removal leaves as it is (D-2) — the one thing a
 * reader who sees a site go would otherwise wonder about.
 */
export const isFromRecord = (kind: RemovalKind): boolean =>
  kind === REMOVAL_KIND.SITE || kind === REMOVAL_KIND.SUBSIDIARY;
