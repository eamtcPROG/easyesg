import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

/**
 * **Neither the form library nor the map library is in a step's first load** (tasks 276.1 and 292; `architecture.md`
 * §12.5.6's task-276 row (1) … (4) and task-292 row).
 *
 * S-07 is the heaviest route and draws a form only once something is opened — a computed figure replaced, a session
 * ended — so those forms are fetched then (`client/on-demand/`), as a site's map is when a reader comes near one. One
 * static import brings either library back to the first load, with nothing to see on the screen and no other check red,
 * which is why the import chains are read here: from the step's page and each layout above it, following every import
 * that is neither type-only nor a dynamic `import()`.
 */
const SRC = join(import.meta.dirname, '..');
const APP = join(SRC, 'app');
const FORMS = new Set(['react-hook-form', '@easyesg/ui/forms']);
/** A site's map (task 292), fetched when a reader first comes near a site: 271 KB compressed, and 144 more for
    its worker (measured, maplibre-gl 6.23.0). */
const MAP = new Set(['maplibre-gl', 'maplibre-gl/dist/maplibre-gl.css']);

const fileAt = (path: string): string | null =>
  ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].map((end) => `${path}${end}`).find((each) => existsSync(each) && statSync(each).isFile()) ?? null;

const resolved = (input: { readonly from: string; readonly specifier: string }): string | null =>
  input.specifier.startsWith('@/')
    ? fileAt(join(SRC, input.specifier.slice(2)))
    : input.specifier.startsWith('.')
      ? fileAt(resolve(dirname(input.from), input.specifier))
      : null;

/** What a module loads as it loads — its imports and re-exports, less the ones the compiler erases. */
const staticImports = (file: string): readonly string[] => {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, false, ts.ScriptKind.TSX);
  return source.statements.flatMap((statement) => {
    if (ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier)) {
      return statement.importClause?.phaseModifier === ts.SyntaxKind.TypeKeyword ? [] : [statement.moduleSpecifier.text];
    }
    if (ts.isExportDeclaration(statement) && statement.moduleSpecifier && ts.isStringLiteral(statement.moduleSpecifier)) {
      return statement.isTypeOnly ? [] : [statement.moduleSpecifier.text];
    }
    return [];
  });
};

/** Every chain from `entries` to one of `packages`, the importer last. */
const chainsTo = (packages: ReadonlySet<string>, entries: readonly string[]): readonly string[] => {
  const reachedFrom = new Map<string, string | null>(entries.map((entry) => [entry, null]));
  const chains: string[] = [];
  const pathTo = (file: string | null): string =>
    file === null ? '' : [pathTo(reachedFrom.get(file) ?? null), relative(SRC, file)].filter(Boolean).join(' → ');
  for (const file of reachedFrom.keys()) {
    for (const specifier of staticImports(file)) {
      if (packages.has(specifier)) chains.push(`${pathTo(file)} → ${specifier}`);
      const next = resolved({ from: file, specifier });
      if (next !== null && !reachedFrom.has(next)) reachedFrom.set(next, file);
    }
  }
  return chains;
};

/** A page and the layouts Next renders around it. */
const routeFiles = (page: string): readonly string[] => {
  const layouts: string[] = [];
  for (let folder = dirname(page); folder.startsWith(APP); folder = dirname(folder)) {
    const layout = fileAt(join(folder, 'layout'));
    if (layout !== null) layouts.push(layout);
  }
  return [page, ...layouts];
};

const page = (...segments: readonly string[]) => join(APP, '[locale]', ...segments, 'page.tsx');

describe('a step’s first load', () => {
  it('reaches the form library by no import', () => {
    expect(chainsTo(FORMS, routeFiles(page('(app)', '(wizard)', 'reports', '[reportId]', '[module]')))).toEqual([]);
  });

  it('reaches the map library by no import', () => {
    expect(chainsTo(MAP, routeFiles(page('(app)', '(wizard)', 'reports', '[reportId]', '[module]')))).toEqual([]);
    // From the one module that draws it, the walk does find it: a renamed package would pass the line above unread.
    const drawn = join(SRC, 'features/wizard/components/fields/site-map/map-canvas.tsx');
    expect(chainsTo(MAP, [drawn])).toHaveLength(MAP.size);
  });

  it('is read by imports that do find it where a screen is a form', () => {
    expect(chainsTo(FORMS, routeFiles(page('(help)', 'help', 'contact'))).length).toBeGreaterThan(0);
  });
});
