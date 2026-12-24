/**
 * The typed axes this product names a row of — B1's two and B7's, at `2026-05-01`.
 *
 * The values are EFRAG's axis keys, used as **message keys** and never rendered, and the literals are written out so the
 * catalogue lookup is type-checked. A dynamic `t(\`names.${axis}\`)` is not — next-intl's translator takes a key from
 * the catalogue's own shape, which is what makes a missing string a compile error rather than a blank on a screen.
 *
 * Its own module since task 292: a site's row is drawn as a card and a subsidiary's address is searched, so the rules
 * that tell those rows read the vocabulary beside the section that names them.
 */
export const TYPED_AXIS = {
  SITE: 'IdentifierOfSiteTypedAxis',
  SUBSIDIARY: 'IdentifierOfSubsidiaryTypedAxis',
  MATERIAL: 'IdentifierOfMaterialTypedAxis',
} as const;
