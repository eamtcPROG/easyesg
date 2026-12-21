import createNextIntlPlugin from 'next-intl/plugin';
import type { NextConfig } from 'next';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const nextConfig: NextConfig = {
  // @easyesg/ui ships raw TypeScript + CSS modules (main → src/index.ts) so both bundlers
  // compile one source of truth; Next only does that for a linked package when told to.
  transpilePackages: ['@easyesg/ui'],

  // §10.4 runs this service at 2 replicas with no host ports. Standalone output is what the
  // Compose image copies; verify its file tracing against pnpm's symlink layout on the first
  // Docker build (root CLAUDE.md) — Next traces real paths, pnpm ships links.
  output: 'standalone',

  // A SECURITY setting, not a performance one (architecture.md §14.2, AD-9). A cache key the
  // compiler generated without knowing about organization_id would leak a rendered page across
  // tenants ABOVE the RLS boundary of AD-2, where none of its probes would see it. The lint rule
  // banning `"use cache"` is the other half; with this off the compiler refuses the directive
  // outright, even if one slipped past the lint. The flag is application-wide, which is why the
  // public zone is cached by static rendering instead (task 74.4; §14.2 amended 23 Oct 2026).
  cacheComponents: false,

  // AD-9: stays off until the wizard's render profile is measured. Turning it on before there
  // is a profile is guessing at which renders are hot. Top-level in Next 16 — it graduated out
  // of `experimental`, where every pre-16 example still puts it.
  reactCompiler: false,

  // NFR-81: fail explicitly rather than silently outside the supported browser matrix.
  poweredByHeader: false,

  experimental: {
    // **Off, because this app rewrites its source locale** (task 287). Next's client otherwise guesses an address's route
    // from the ones it has seen, matching address parts to folders — and `localePrefix: 'as-needed'` serves Romanian with
    // no locale part, so `/register/unknown` taught it `[locale]/[...rest]` with `register` for a locale. Every two-part
    // Romanian link was then guessed as a 404, refused by the server's answer and asked for again, with no end: about two
    // hundred requests a second from one open page. Its own notes list rewrites as a limitation. The cost of `false` is one
    // small request before a route first met is prefetched. `e2e/web/address-states.spec.ts` counts the requests.
    optimisticRouting: false,

    // Each route loads the styles of what it draws (task 273; architecture.md §12.5.6's task-273 row). Turbopack's default
    // merges small stylesheets without asking which route needs them, and beside the design system's `sideEffects` that
    // put `Panel`'s own padding after the forms' on the identity screens. `'graph'` groups by route and keeps each
    // route's import order; across navigations no order holds, so an app's class outranks a component's by specificity
    // (`src/test/stylesheet-order.spec.ts`).
    cssChunking: 'graph',
  },
};

export default withNextIntl(nextConfig);
