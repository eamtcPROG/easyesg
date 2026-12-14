import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { ro } from './whole-catalogue';

/**
 * **Each screen's words load with its screen, and it is given exactly the words it reads** (task 277.2;
 * `architecture.md` §12.5.6's task-277 row (5)).
 *
 * The catalogue is typed whole, so a screen reading a namespace its route does not provide compiles, and renders a key's
 * fallback where a sentence should be. Nothing else sees the other direction either: a slice a route provides and its
 * screen never reads is weight with no symptom. So both are read from the source — the namespaces named by every module
 * a route reaches by a static import, against the word files the route itself imports — and the root, the sign-in
 * screens and the chrome are held to naming none.
 */
const SRC = join(import.meta.dirname, '..');
const ROUTES = join(SRC, 'app', 'routes');
const WORDS = join(SRC, 'messages', 'ro');
const ROOT_WORDS = 'console.json';

const fileAt = (path: string): string | null =>
  ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].map((end) => `${path}${end}`).find((each) => existsSync(each) && statSync(each).isFile()) ?? null;

const resolved = (input: { readonly from: string; readonly specifier: string }): string | null =>
  input.specifier.startsWith('~/')
    ? fileAt(join(SRC, input.specifier.slice(2)))
    : input.specifier.startsWith('.')
      ? fileAt(resolve(dirname(input.from), input.specifier))
      : null;

const parsed = (file: string) =>
  ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, false, ts.ScriptKind.TSX);

/** The files a module loads as it loads, less the imports the compiler erases. */
const imports = (file: string): readonly string[] =>
  parsed(file).statements.flatMap((statement) => {
    const specifier =
      ts.isImportDeclaration(statement) && statement.importClause?.phaseModifier !== ts.SyntaxKind.TypeKeyword
        ? statement.moduleSpecifier
        : ts.isExportDeclaration(statement) && !statement.isTypeOnly
          ? statement.moduleSpecifier
          : undefined;
    const next = specifier && ts.isStringLiteral(specifier) ? resolved({ from: file, specifier: specifier.text }) : null;
    return next === null ? [] : [next];
  });

/** Everything `entry` reaches, itself first. The generated route tree is every route at once, so it is not entered. */
const reachedFrom = (entry: string): readonly string[] => {
  const reached = new Set([entry]);
  for (const file of reached) {
    if (file.endsWith('.json') || file.endsWith('route-tree.gen.ts')) continue;
    imports(file).forEach((next) => reached.add(next));
  }
  return [...reached];
};

/** The screens' namespaces a module names in a string — its comments are not strings. */
const namespacesNamed = (file: string): readonly string[] => {
  const found: string[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node)) {
      const namespace = /^platform\.(\w+)/u.exec(node.text)?.[1];
      if (namespace !== undefined) found.push(namespace);
    }
    ts.forEachChild(node, visit);
  };
  visit(parsed(file));
  return found;
};

const sorted = (values: Iterable<string>): readonly string[] => [...new Set(values)].toSorted();

const read = (entry: string): readonly string[] =>
  sorted(reachedFrom(entry).filter((file) => !file.endsWith('.json')).flatMap(namespacesNamed));

/** `support-access.json` holds `platform.supportAccess`. */
const namespaceOf = (file: string): string =>
  basename(file, '.json').replaceAll(/-(\w)/gu, (_match, letter: string) => letter.toUpperCase());

const wordFiles = (files: readonly string[]): readonly string[] => files.filter((file) => dirname(file) === WORDS);

const routesUnder = (folder: string): readonly string[] =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.tsx'))
    .map((entry) => join(entry.parentPath, entry.name));

const screens = routesUnder(join(ROUTES, '_realm'));
const frame = [
  join(SRC, 'app', 'providers', 'providers.tsx'),
  ...['__root.tsx', '_realm.tsx', '_focus.tsx', 'index.tsx'].map((name) => join(ROUTES, name)),
  ...routesUnder(join(ROUTES, '_focus')),
];
const named = (file: string): readonly [string, string] => [relative(ROUTES, file), file];

describe("the console's words", () => {
  it('are read by some screen, whichever file they are in', () => {
    const slices = readdirSync(WORDS).filter((name) => name !== ROOT_WORDS).map(namespaceOf);

    expect(sorted(screens.flatMap(read))).toEqual(slices.toSorted());
    expect(Object.keys(ro.platform).toSorted()).toEqual(slices.toSorted());
  });

  it.each(screens.map(named))('%s provides the words its screen reads, and no others', (_name, file) => {
    expect(sorted(wordFiles(imports(file)).map(namespaceOf))).toEqual(read(file));
  });

  it.each(frame.map(named))('%s reads no screen’s words', (_name, file) => {
    expect(read(file)).toEqual([]);
    expect(wordFiles(reachedFrom(file)).filter((each) => basename(each) !== ROOT_WORDS)).toEqual([]);
  });
});
