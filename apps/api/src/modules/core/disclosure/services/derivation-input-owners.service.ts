import { Inject, Injectable } from '@nestjs/common';
import type { DerivationInputOwners } from '@api/contracts/derivation-input-owners.port';
import { DERIVATIONS, type Derivations } from '../interfaces/derivation.interface';
import { OPERAND_SOURCE } from '../models/derivation.model';

/**
 * `DERIVATION_INPUT_OWNERS` (task 295) over the derivations in force — the first figure that names an input owns it,
 * where S-07 draws the box once per step whatever else the value feeds.
 */
@Injectable()
export class DerivationInputOwnersService implements DerivationInputOwners {
  constructor(@Inject(DERIVATIONS) private readonly derivations: Derivations) {}

  owners(query: { readonly standard: string }): ReadonlyMap<string, string> {
    const owners = new Map<string, string>();
    for (const derivation of this.derivations.all(query).values()) {
      for (const operand of Object.values(derivation.operands)) {
        if (operand.from === OPERAND_SOURCE.INPUT && !owners.has(operand.key)) owners.set(operand.key, derivation.element);
      }
    }
    return owners;
  }
}
