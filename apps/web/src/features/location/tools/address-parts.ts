import type { AddressMatch } from '@easyesg/contracts';
import { sameTown, streetLine } from './address-words';

/** What a chosen address says of the parts a form asks for apart; `null` where it says nothing and the form's own stands. */
export interface AddressParts {
  readonly street: string | null;
  readonly town: string;
  /** `''` where the one held is another town's. */
  readonly postalCode: string | null;
}

/**
 * A chosen address in the parts a form asks for (tasks 292, 316), the one rule the report's site, the company's site and
 * its registered address are all filled by.
 *
 * - **A town chosen by itself leaves the street as it was**: the reader named where the place is, not that it has no
 *   street.
 * - **An address with no postal code empties one that belonged to another town**, and leaves it where the town is the
 *   same, since the map simply does not know it.
 */
export function addressParts(input: { readonly match: AddressMatch; readonly heldTown: string }): AddressParts {
  const { match, heldTown } = input;
  const stayed = sameTown({ held: heldTown, found: match.settlement });
  return {
    street: streetLine(match),
    town: match.settlement,
    postalCode: match.postalCode ?? (stayed ? null : ''),
  };
}
