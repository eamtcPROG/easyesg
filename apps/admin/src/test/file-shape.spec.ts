import { readFileSync, readdirSync } from 'node:fs';
import { join, sep } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

/**
 * What a file of the console holds, given a failing state (task 299), beside `folder-shape.spec.ts`, which holds where one
 * stands.
 *
 * - **A file declares one component** (`one-idea-per-file`'s `file-one-idea`), so its docblock has one thing to explain.
 *   A component is a function with a component's name, whatever it returns: one that answers a sentence and no element
 *   counts, and a second name for the same function, `memo(Panel)`, does not.
 * - **A file in a `shared/` says why it is there** (`one-kind-per-folder`'s `shared-admission-test`): a docblock of its
 *   own names that folder, or the admission test. Whether the readers it names are its readers is a review's to see. A
 *   stylesheet is its component's and says nothing of its own.
 */
const SRC = join(import.meta.dirname, '..');

const FILES = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
  .map((path) => path.split(sep).join('/'))
  .filter((path) => /\.tsx?$/.test(path) && !/\.(spec|test|d|gen)\.tsx?$/.test(path))
  .sort();

const COMPONENTS = FILES.filter((path) => path.endsWith('.tsx'));
const SHARED = FILES.filter((path) => path.split('/').slice(0, -1).includes('shared'));

/** `AccessList`, and neither `GET`, which is a route's method, nor `CHANNELS`, which is a constant. */
const COMPONENT_NAME = /^[A-Z]\w*[a-z]/;

/** What wraps a component written in place: the function inside it is the component. */
const WRAPPERS: ReadonlySet<string> = new Set(['memo', 'forwardRef']);

const isFunction = (node: ts.Expression | undefined): boolean =>
  node !== undefined &&
  (ts.isArrowFunction(node) ||
    ts.isFunctionExpression(node) ||
    (ts.isCallExpression(node) && WRAPPERS.has(node.expression.getText()) && isFunction(node.arguments[0])));

const componentsOf = (source: string): readonly string[] => {
  const file = ts.createSourceFile('file.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  return file.statements
    .flatMap((statement) => {
      if (ts.isFunctionDeclaration(statement)) return [statement.name?.text ?? ''];
      if (!ts.isVariableStatement(statement)) return [];
      return statement.declarationList.declarations
        .filter((declaration) => isFunction(declaration.initializer))
        .map((declaration) => declaration.name.getText());
    })
    .filter((name) => COMPONENT_NAME.test(name));
};

/** A folder's path through a `shared/`, or the test by its name. */
const ADMISSION = /`(?:[\w.-]+\/)*shared\/(?:[\w-]+\/)*`|admission test/i;

/** Its docblocks as running text, since a sentence may break anywhere across their lines. */
const docblocksOf = (source: string): string =>
  (source.match(/\/\*\*[\s\S]*?\*\//g) ?? []).join('\n').replace(/\n\s*\*\s?/g, ' ');

const saysWhyItIsShared = (source: string): boolean => ADMISSION.test(docblocksOf(source));

const sourceOf = (path: string): string => readFileSync(join(SRC, path), 'utf8');

describe('what a file holds', () => {
  // Guards the guard: a root pointed elsewhere, or a filter that dropped a tree, would find nothing to refuse.
  it('reads the files it means to', () => {
    expect(COMPONENTS).toEqual(
      expect.arrayContaining([
        'app/routes/_realm.tsx',
        'features/platform/taxonomy/components/run/page/run-page.tsx',
        'realm/components/sign-in/sign-in-screen.tsx',
        'shared/screen-card.tsx',
      ]),
    );
    expect(SHARED).toEqual(
      expect.arrayContaining([
        'features/platform/configuration/components/shared/table/rules-table.tsx',
        'realm/components/shared/session-ended.tsx',
        'shared/screen-card.tsx',
      ]),
    );
  });

  it.each([
    ['two functions', 'export function List() { return <ul />; }\nfunction Row() { return <li />; }', ['List', 'Row']],
    ['one that answers words', "export function Note() { return <p />; }\nfunction Words() { return 'x'; }", ['Note', 'Words']],
    ['one written inside a wrapper', 'export const Row = memo(({ id }) => <li>{id}</li>);', ['Row']],
    ['one, and its second name', 'function PanelSection() { return <p />; }\nexport const Panel = memo(PanelSection);', ['PanelSection']],
    ['one, beside a method, a constant and a helper', 'const ROWS = () => 1;\nconst strong = () => <b />;\nexport function List() { return <ul />; }', ['List']],
  ])('finds the components of a file with %s', (_, source, expected) => {
    expect(componentsOf(source)).toEqual(expected);
  });

  it('declares one component', () => {
    const several = COMPONENTS.map((path) => ({ path, components: componentsOf(sourceOf(path)) }))
      .filter(({ components }) => components.length > 1)
      .map(({ path, components }) => `${path} declares ${components.join(', ')}`);
    expect(several).toEqual([]);
  });

  it.each([
    ['names the folder', '/**\n * A row.\n *\n * **In `list/shared/`** because both lists draw it.\n */', true],
    ['names the test', '/** **Admission\n * test**: both lists draw it. */', true],
    ['names a file of another one', '/** As `shared/other-row.tsx` does. */', false],
    ['says so outside a docblock', '// In `shared/` because both lists draw it.', false],
  ])('tells a docblock that %s', (_, source, expected) => {
    expect(saysWhyItIsShared(source)).toBe(expected);
  });

  it('says why it is in a `shared/`', () => {
    expect(SHARED.filter((path) => !saysWhyItIsShared(sourceOf(path)))).toEqual([]);
  });
});
