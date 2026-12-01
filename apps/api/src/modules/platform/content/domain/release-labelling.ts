import { DISCLOSURE_CATALOGUES } from '@api/modules/platform/localization/constants/disclosure-catalogues';

/**
 * What the release labels, as an article's publication rule asks it (task 229; `architecture.md` §12.5.6's task-229 row
 * (1)): a taxonomy version the committed catalogues carry, and a field of it they name. **The committed catalogues, read
 * as the validation rule set's rule reads its wording** — the seed loader starts no container, so a rule that needed the
 * label resolver injected would not reach the one path that publishes the starter library. Romanian is asked: it is the
 * source every catalogue is complete in (`disclosure-label.artefact.spec.ts`).
 */
export interface TaxonomyLabelling {
  readonly hasVersion: (version: string) => boolean;
  readonly hasField: (field: { readonly version: string; readonly key: string }) => boolean;
}

export const RELEASE_LABELLING: TaxonomyLabelling = {
  hasVersion: (version) => Object.hasOwn(DISCLOSURE_CATALOGUES, version),
  hasField: ({ version, key }) => {
    const labels = Object.hasOwn(DISCLOSURE_CATALOGUES, version) ? DISCLOSURE_CATALOGUES[version].labels.ro : {};
    return Object.hasOwn(labels, key);
  },
};
