import { OPERAND_SOURCE, type Derivation } from '../models/derivation.model';
import { scopeAsks, type ReportScope } from '../models/report.model';

/**
 * The modules a derivation input is answered in (task 62.5): those of every figure a formula computes from it, that the
 * report's scope asks — so writing C8's thresholds reaches C8, and B8's turnover inputs reach B8. The modules
 * `inputRefusal` asks whether any is in scope; here, which.
 */
export function inputModules(input: {
  readonly inputKey: string;
  readonly derivations: ReadonlyMap<string, Derivation>;
  readonly modulesOf: (elementKey: string) => readonly string[];
  readonly scope: ReportScope;
}): readonly string[] {
  const modules = new Set<string>();
  for (const derivation of input.derivations.values()) {
    const reads = Object.values(derivation.operands).some(
      (operand) => operand.from === OPERAND_SOURCE.INPUT && operand.key === input.inputKey,
    );
    if (!reads) continue;
    for (const moduleKey of input.modulesOf(derivation.element)) {
      if (scopeAsks({ scope: input.scope, module: moduleKey })) modules.add(moduleKey);
    }
  }
  return [...modules];
}
