import type { AddressMatch } from '@easyesg/contracts';
import { searchFolded } from '@easyesg/i18n';

/**
 * How an address the search answered reads (task 292): the street and number over where they are, as the list's two
 * lines, or the whole of it as one line where a single field holds an address.
 *
 * **The district is named only where it says more than the town does.** Two villages called *Costești* are told apart by
 * it; *Bălți, Municipiul Bălți* says one thing twice.
 */
const folded = (text: string): string => searchFolded({ text, locale: 'ro' });

/** Whether two names are one town, however each was typed. */
export const sameTown = (input: { readonly held: string; readonly found: string }): boolean =>
  folded(input.held) === folded(input.found);

const listed = (parts: readonly (string | null)[]): string => parts.filter((part) => part !== null && part !== '').join(', ');

/** The district, or `null` where it repeats the town. */
const tellingDistrict = ({ district, settlement }: AddressMatch): string | null =>
  district !== null && ` ${folded(district)} `.includes(` ${folded(settlement)} `) ? null : district;

/** The street and number, or `null` for a town or village chosen by itself. */
export const streetLine = ({ street, houseNumber }: AddressMatch): string | null =>
  street === null ? null : [street, houseNumber].filter((part) => part !== null).join(' ');

/** The match's first line: its street and number, else its town. */
export const addressTitle = (match: AddressMatch): string => streetLine(match) ?? match.settlement;

/** Its second: the town where the first line is a street, then what tells it from its namesakes. */
export const addressPlace = ({ match, country }: { readonly match: AddressMatch; readonly country: string }): string =>
  listed([match.street === null ? null : match.settlement, tellingDistrict(match), match.postalCode, country]);

/** The whole address in one line. */
export const addressLine = (input: { readonly match: AddressMatch; readonly country: string }): string =>
  listed([addressTitle(input.match), addressPlace(input)]);
