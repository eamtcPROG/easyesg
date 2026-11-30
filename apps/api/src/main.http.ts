import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule } from '@nestjs/swagger';
import { json, type Express } from 'express';
import { AppModule } from './app.module';
import { DEFAULT_JSON_BODY_LIMIT } from './app/constants/request-body.constants';
import configuration from './config/configuration';
import { VALUES_WRITE_BODY_LIMIT } from './modules/core/disclosure/dto/wizard-step.dto';
import { ENTITY_WRITE_BODY_LIMIT } from './modules/core/entity/dto/reporting-entity.dto';
import { MAPPING_WRITE_BODY_LIMIT } from './modules/platform/taxonomy/dto/taxonomy-console.dto';
import { ProblemDetailsFilter } from './app/filters/problem-details.filter';
import { correlationMiddleware } from './infrastructure/observability/correlation.middleware';
import { initialiseCatalogue } from './app/messages/catalogue';
import { buildOpenApiDocument } from './infrastructure/openapi/document.factory';
import { rollbackTenantTransaction } from './infrastructure/persistence/tenant-transaction';
import { TicketWsAdapter } from './modules/platform/push/providers/ticket-ws-adapter';

/** The versioned surface's prefix — the global prefix, and the parser paths of the writes that state their own limit. */
const API_PREFIX = 'api/v1';

/**
 * Everything that shapes the HTTP surface, in one place so it cannot drift from what is tested.
 *
 * `bootstrapHttp` calls this and then listens; the e2e suite calls it and does not. That matters
 * more than it looks: an end-to-end test against a hand-assembled app proves the pipeline that
 * test built, not the one that ships — and the first casualty is usually the global prefix or the
 * filter registration order, both of which are silent when wrong.
 */
export function configureHttpApp(app: NestExpressApplication): void {
  // `health` stays outside the versioned surface; NFR-16's route-coverage gate treats that
  // as an allowlist entry rather than an exemption.
  app.setGlobalPrefix(API_PREFIX, { exclude: ['health'] });

  // AD-15's socket (task 147): Nest's `ws` adapter, with the ticket judged before the handshake. Set here, where every
  // suite and the real bootstrap pass, because an application created without it falls back to Socket.IO's adapter,
  // which is not installed, and fails to initialise its gateway.
  app.useWebSocketAdapter(new TicketWsAdapter(app));

  // §12.5.6's admin-realm CORS row (task 23): exactly one allowed origin — the console — with
  // credentials, because `admin.<host>` → `api.<host>` is cross-origin by design (NFR-65's
  // separate cookie scope; apps/admin declines a dev proxy for the same reason). The web tier
  // needs no CORS entry: its browser traffic terminates at its own origin's pass-through, and
  // its server tier is not a browser. Configured here rather than in bootstrap so the e2e
  // suite runs the same surface that ships.
  // The one-element ARRAY is load-bearing: a plain string makes the cors middleware reflect
  // that value on every response regardless of the requester, while the array form matches the
  // request's Origin against it and withholds the header otherwise — refusal by silence, which
  // is the §12.5.6 posture (a foreign origin learns nothing, not even the console's address).
  app.enableCors({
    origin: [configuration().admin.origin],
    credentials: true,
  });

  // app.use, not MiddlewareConsumer: this must wrap the guards, and Express 5 changed
  // wildcard path matching.
  app.use(correlationMiddleware);

  // Tasks 259 and 261 (§12.5.6's task-259 and task-261 rows): the request body's limit, stated rather than inherited.
  // Each write whose DTO admits more than 100 KiB has its own parser first, sized to the largest body a legitimate
  // write takes; then every other route's. Four things hold this shape:
  //   - **All are registered here, before `init`, and the last is not optional.** Nest adds its default JSON parser
  //     at `init` only where no layer named `jsonParser` is already on the stack, so the routes' parsers alone would
  //     leave every other route parsing nothing.
  //   - **A route's own comes first**: a request it has read is finished, and the last parser passes it by.
  //   - **Task 261's are bound to their method as well as their path**, so the entity's archive, its history and A-04's
  //     proposal, which share a prefix, keep the default. The disclosure write's is task 259's, on every method.
  //   - **After the correlation middleware**, so a body refused as too large is answered with its correlation id.
  // The routes' parsers keep no raw body: only a webhook's signature needs one, and none of these is a webhook. A-03's
  // draft save keeps the default, which is its bound (§12.5.6's task-261 row (3)).
  app.use(`/${API_PREFIX}/reports/:id/values`, json({ limit: VALUES_WRITE_BODY_LIMIT }));
  const routes: Express = app.getHttpAdapter().getInstance();
  routes.post(`/${API_PREFIX}/entities`, json({ limit: ENTITY_WRITE_BODY_LIMIT }));
  routes.patch(`/${API_PREFIX}/entities/:entityId`, json({ limit: ENTITY_WRITE_BODY_LIMIT }));
  routes.put(`/${API_PREFIX}/admin/taxonomy/mappings/:from/:to`, json({ limit: MAPPING_WRITE_BODY_LIMIT }));
  app.useBodyParser('json', { limit: DEFAULT_JSON_BODY_LIMIT });

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      // whitelist strips unknown properties; forbidNonWhitelisted turns a typo in a client
      // payload into a 400 rather than a value silently ignored.
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );

  // Registered first — see the note in ProblemDetailsFilter about filter scan order.
  //
  // The rollback is passed in here rather than lived inside the filter so the filter stays a pure
  // error formatter with no persistence dependency. It is the only component every failure
  // reaches: a guard that throws never reaches an interceptor, so TransactionInterceptor's commit
  // has no rollback counterpart and this is it (§6.2).
  app.useGlobalFilters(new ProblemDetailsFilter(() => rollbackTenantTransaction()));

  // The interactive UI over the SAME document the CI gate diffs (P-5, DR-11) — one generator,
  // two consumers, so what a developer clicks through cannot drift from what the contract says.
  // Mounted here rather than in bootstrapHttp because this file's whole point is that the e2e
  // suite runs the same surface that ships; a docs route mounted only at boot would be the one
  // route no test ever saw. Serves the UI at /docs and the raw document at /docs-json.
  //
  // `/docs` sits outside `/api/v1` like `health`, and NFR-16's route-coverage diff treats both
  // as explicit allowlist entries. The mount is unconditional: whether the production edge
  // exposes /docs is task 71's routing decision, and a config flag here deferring it would be
  // the flag-that-defers-a-choice anti-pattern CLAUDE.md names. `persistAuthorization` keeps a
  // pasted bearer token across reloads — usable the day task 21 starts issuing them.
  SwaggerModule.setup('docs', app, buildOpenApiDocument(app), {
    swaggerOptions: { persistAuthorization: true },
  });
}

export async function bootstrapHttp(): Promise<void> {
  // Before anything can serve. The ICU engine is ESM-only and this app is CommonJS, so the
  // catalogue is loaded through a dynamic import (see app/messages/catalogue.ts). A request
  // served before this resolves would carry no wording at all — problem documents with no
  // title, envelope messages with no text.
  await initialiseCatalogue();

  // rawBody is required for webhook HMAC verification: re-serialising JSON changes the
  // bytes the provider signed, and the signature fails for reasons that look like anything
  // except the real cause.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });

  configureHttpApp(app);

  app.enableShutdownHooks();

  const port = Number.parseInt(process.env.PORT ?? '3000', 10);
  await app.listen(port);
}
