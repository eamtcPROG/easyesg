import type { RulesConsoleStore } from '../interfaces/rules-console-store.interface';
import type { RuleFamilySet } from '../models/rules-console.model';

/** A-05's read (tasks 67.8, 295): every set of the three families — its revisions in force and its draft. */
export class ReadRulesConsole {
  constructor(private readonly store: RulesConsoleStore) {}

  execute(): Promise<readonly RuleFamilySet[]> {
    return this.store.sets();
  }
}
