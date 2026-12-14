import { readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

/**
 * **No style depends on which stylesheet loaded last** (task 273; `architecture.md` §12.5.6's task-273 row).
 *
 * Each route loads the styles of what it draws, so two CSS modules may reach the browser in two files, and a
 * client-side navigation appends the file it lacks after the ones already there. Where an app's class lands on an
 * element a component has already dressed — `<Panel className={styles.formPanel}>` — and both set one property at one
 * specificity, the later file wins: right on a first load, wrong after some navigations, and invisible to a unit
 * spec and to `next dev`. The remedy is a second class in the selector, `.loading .loadingRow` or
 * `.formPanel.formPanel`, which outranks the component's one class in any order.
 *
 * Read from the sources of this app and `packages/ui` together: every `className` that puts two modules' classes on
 * one element, whether written there, handed to a component that takes one, or on the child of an `asChild`. What it
 * does not read is a rule that reaches a component's element by a combinator, `.columns > *`.
 */
const SRC = join(import.meta.dirname, '..');
const UI = resolve(SRC, '../../../packages/ui/src');
const ROOTS = [SRC, UI];

/** A class as its stylesheet declares it. */
interface StyleClass {
  readonly stylesheet: string;
  readonly name: string;
}

interface Rule {
  readonly selector: string;
  /** Its specificity as one number: classes, attributes and pseudo-classes, then elements. No module names an id. */
  readonly weight: number;
  /** The element's own state, `:hover` — a rule in one state contests only a rule in the same one. */
  readonly state: string;
  readonly target: string;
  readonly declarations: ReadonlyMap<string, string>;
}

const filesUnder = (root: string): readonly string[] =>
  readdirSync(root, { recursive: true, encoding: 'utf8' }).map((path) => join(root, path));

const lastCompound = (selector: string): string => selector.split(/[\s>+~]+(?![^(]*\))/u).at(-1) ?? selector;

/** Innermost blocks only, so a rule inside `@media` is read and its at-rule is not. */
const rulesOf = (css: string): readonly Rule[] =>
  [...css.replaceAll(/\/\*[\s\S]*?\*\//gu, '').matchAll(/([^{};]+)\{([^{}]*)\}/gu)].flatMap(([, selectors = '', body = '']) => {
    const declarations = new Map(
      body
        .split(';')
        .map((line) => [line.slice(0, line.indexOf(':')).trim(), line.slice(line.indexOf(':') + 1).trim()] as const)
        .filter(([property]) => /^[a-z]/u.test(property)),
    );
    return selectors.split(/,(?![^(]*\))/u).map((written) => {
      const selector = written.trim();
      const weighed = selector.replaceAll(/:where\([^)]*\)/gu, '');
      return {
        selector,
        weight:
          (weighed.match(/\.[\w-]+|\[[^\]]+\]|(?<!:):(?!:|not\b|is\b|has\b)[\w-]+/gu) ?? []).length * 100 +
          (weighed.match(/(?<![\w.:[-])[a-z][\w-]*|::[\w-]+/gu) ?? []).length,
        state: (lastCompound(weighed).match(/:[\w-]+/gu) ?? []).join(''),
        target: lastCompound(selector),
        declarations,
      };
    });
  });

const stylesheets = new Map<string, readonly Rule[]>();
const rulesFor = ({ stylesheet, name }: StyleClass): readonly Rule[] => {
  const rules = stylesheets.get(stylesheet) ?? rulesOf(readFileSync(stylesheet, 'utf8'));
  stylesheets.set(stylesheet, rules);
  return rules.filter((rule) => new RegExp(`\\.${name}(?![\\w-])`, 'u').test(rule.target));
};

/** One name for a property spelled two ways. */
const PHYSICAL: Readonly<Record<string, string>> = {
  'inline-size': 'width',
  'block-size': 'height',
  'min-inline-size': 'min-width',
  'min-block-size': 'min-height',
  'max-inline-size': 'max-width',
  'max-block-size': 'max-height',
};
const physical = (property: string): string => PHYSICAL[property] ?? property;

/** What a shorthand sets besides itself: `padding-block` under `padding`, `line-height` under `font`, and no radius under `border`. */
const sets = (property: string, part: string): boolean =>
  property === part ||
  (part.startsWith(`${property}-`) && part !== 'border-radius') ||
  (property === 'font' && part === 'line-height');

const overlaps = (one: string, other: string): boolean => {
  const [a, b] = [physical(one), physical(other)];
  return sets(a, b) || sets(b, a);
};

/** What two classes of two stylesheets both set on one element, with nothing but load order to settle it. */
const contests = (one: StyleClass, other: StyleClass): readonly string[] =>
  rulesFor(one).flatMap((a) =>
    rulesFor(other)
      .filter((b) => a.weight === b.weight && a.state === b.state)
      .flatMap((b) =>
        [...a.declarations].flatMap(([property, value]) =>
          [...b.declarations]
            .filter(([against, held]) => overlaps(property, against) && value !== held)
            .map(([against]) => `${basename(one.stylesheet)} ${a.selector} { ${property} } against ${basename(other.stylesheet)} ${b.selector} { ${against} }`),
        ),
      ),
  );

interface Dressed {
  readonly site: string;
  /** The component given the `className`, or an HTML tag. */
  readonly tag: string;
  /** The classes the expression names, and whether it passes on the `className` its own component was given. */
  readonly classes: readonly StyleClass[];
  readonly passesOn: boolean;
  /** The component this element is the `asChild` child of. */
  readonly slottedInto: string | undefined;
  /** The exported component the element is written in. */
  readonly within: string;
}

const tagOf = (element: ts.JsxOpeningLikeElement): string => element.tagName.getText();

const attribute = (element: ts.JsxOpeningLikeElement, name: string): ts.JsxAttribute | undefined =>
  element.attributes.properties.find(
    (property): property is ts.JsxAttribute => ts.isJsxAttribute(property) && property.name.getText() === name,
  );

const slotOf = (element: ts.JsxOpeningLikeElement): string | undefined => {
  const own = ts.isJsxSelfClosingElement(element) ? element : element.parent;
  const parent = ts.isJsxElement(own.parent) ? own.parent.openingElement : undefined;
  return parent !== undefined && attribute(parent, 'asChild') !== undefined ? tagOf(parent) : undefined;
};

/** Every element of a file that is given a class, with the stylesheets its names stand for. */
const dressedIn = (path: string): readonly Dressed[] => {
  const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const imported = new Map<string, string>();
  const constants = new Map<string, string>();
  const found: Dressed[] = [];
  const visit = (node: ts.Node, within: string): void => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier) && node.moduleSpecifier.text.endsWith('.module.css')) {
      const { text } = node.moduleSpecifier;
      const from = text.startsWith('@/') ? join(SRC, text.slice(2)) : resolve(dirname(path), text);
      if (node.importClause?.name !== undefined) imported.set(node.importClause.name.text, from);
    }
    if (ts.isVariableDeclaration(node) && node.initializer !== undefined) constants.set(node.name.getText(), node.initializer.getText());
    const given = ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node) ? attribute(node, 'className') : undefined;
    if (given?.initializer !== undefined && (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node))) {
      const inline = given.initializer.getText();
      // `className={classes}`: the list a component built above its `return`.
      const written = constants.get(inline.slice(1, -1)) ?? inline;
      found.push({
        site: relative(resolve(SRC, '../../..'), path),
        tag: tagOf(node),
        classes: [...imported].flatMap(([local, stylesheet]) =>
          [...written.matchAll(new RegExp(`\\b${local}(?:\\.(\\w+)|\\[)`, 'gu'))].flatMap(([, name]) =>
            // `styles[shape]` may be any class the stylesheet declares.
            name === undefined ? classNamesOf(stylesheet).map((each) => ({ stylesheet, name: each })) : [{ stylesheet, name }],
          ),
        ),
        passesOn: /\bclassName\b/u.test(written),
        slottedInto: slotOf(node),
        within,
      });
    }
    const name = ts.isFunctionDeclaration(node) && node.name !== undefined ? node.name.text : within;
    node.forEachChild((child) => visit(child, name));
  };
  visit(source, '');
  return found;
};

const classNamesOf = (stylesheet: string): readonly string[] => [
  ...new Set([...readFileSync(stylesheet, 'utf8').replaceAll(/\/\*[\s\S]*?\*\//gu, '').matchAll(/\.([a-z][\w-]*)/giu)].flatMap(([, name]) => name ?? [])),
];

const dressed = ROOTS.flatMap(filesUnder)
  .filter((path) => path.endsWith('.tsx') && !path.endsWith('.spec.tsx'))
  .flatMap(dressedIn);

/** The classes a component has already put on the element it passes its `className` to, through any it wraps. */
const ownClasses = (component: string, seen: ReadonlySet<string> = new Set()): readonly StyleClass[] =>
  seen.has(component)
    ? []
    : dressed
        .filter((element) => element.passesOn && element.within === component)
        .flatMap((element) => [...element.classes, ...ownClasses(element.tag, new Set([...seen, component]))]);

/** Each pair of classes from two stylesheets that one element wears. */
const pairs = dressed.flatMap((element) =>
  element.classes.flatMap((own) =>
    [...element.classes, ...ownClasses(element.tag), ...(element.slottedInto === undefined ? [] : ownClasses(element.slottedInto))]
      .filter((other) => other.stylesheet !== own.stylesheet)
      .map((other) => ({ site: element.site, own, other })),
  ),
);

describe('a class set on an element a component has dressed', () => {
  // Guards the guard: an index that stopped resolving a component would find no pair and pass.
  it.each([
    ['handed to a component', 'identity-screens.module.css', 'panel.module.css'],
    ['handed to one that chooses its class by a variable', 'centre.module.css', 'skeleton.module.css'],
    ['on the child of an asChild', 'module-rail.module.css', 'text-link.module.css'],
    ['beside another of the same element', 'text-area.module.css', 'text-field.module.css'],
  ])('is read where it is %s', (_, own, other) => {
    expect(pairs.some((pair) => basename(pair.own.stylesheet) === own && basename(pair.other.stylesheet) === other)).toBe(true);
  });

  it('outranks the component’s own by specificity, never by which stylesheet loaded last', () => {
    expect([...new Set(pairs.flatMap(({ site, own, other }) => contests(own, other).map((contest) => `${site}: ${contest}`)))]).toEqual([]);
  });
});
