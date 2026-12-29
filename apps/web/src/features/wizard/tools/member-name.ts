import type { DisclosureOption } from '@easyesg/contracts';

/**
 * What a member is called. **One function, because a row and its picker name the same member in one render**: the
 * combobox shows it as the chosen option and the legend above it as the row's name, so two copies could name one
 * pollutant two ways with nothing failing.
 *
 * The stored value is the member's XBRL name, so falling back to it would print `AmmoniaNH3Member` at a reporter. The
 * classification's own code is the honest middle step; a neutral word is the floor.
 */
export const memberName = (member: DisclosureOption | undefined, unnamed: string): string =>
  member?.label ?? member?.code ?? unnamed;
