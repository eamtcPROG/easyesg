/**
 * The funnel's rows (task 69.3; row (2)): the Basic modules of a version, in its order — `B1` … `B11`. **By the letter
 * a module's reference begins with**, the standard's own naming, which `core/disclosure`'s `scopeAsks` reads too; this
 * module may not import it, so the rule is stated here as well.
 */
export const basicModules = (modules: readonly string[]): readonly string[] =>
  modules.filter((module) => !module.startsWith('C'));
