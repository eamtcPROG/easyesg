import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import configuration, { APP_MODE, type AppConfig } from '@api/config/configuration';
import {
  ADMIN_READONLY_DATA_SOURCE,
  BILLING_DATA_SOURCE,
  CORE_DATA_SOURCE,
  adminReadOnlyDataSourceOptions,
  billingDataSourceOptions,
  coreDataSourceOptions,
} from './data-source';

/**
 * Registers AD-14's two `DataSource`s. Deferred to task 11 rather than task 9 because this is what
 * makes the app need a database at boot, and nothing needed a connection until now.
 *
 * **`billing` is registered only when the context is enabled, and that is NFR-1's mechanism.**
 * With `BILLING_ENABLED=false` the compliance core must still pass UC-17…48 end to end, and the
 * honest way to test it is for the connection not to exist — not for it to exist and go unused. It
 * also makes a cross-context entity relation impossible to *declare* rather than merely forbidden
 * (DR-1): there is no second `DataSource` to name.
 *
 * `@Global` so `@InjectDataSource(CORE_DATA_SOURCE)` resolves from `app/` without every consumer
 * re-importing this module. The tenant transaction is a cross-cutting obligation discharged once
 * at the request edge (§6.2), not a per-module dependency.
 */

/**
 * Read at module-definition time, which is the one thing `ConfigService` cannot serve: whether a
 * module is imported has to be decided before dependency injection exists to answer it. This calls
 * the same `configuration()` factory `ConfigModule` is given, so there is one parse of the
 * environment shape and not two readings of `process.env` that could disagree.
 */
const { billingEnabled, mode } = configuration();

@Global()
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      name: CORE_DATA_SOURCE,
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppConfig, true>) =>
        coreDataSourceOptions(configFrom(config)),
    }),
    ...(billingEnabled
      ? [
          TypeOrmModule.forRootAsync({
            name: BILLING_DATA_SOURCE,
            inject: [ConfigService],
            useFactory: (config: ConfigService<AppConfig, true>) =>
              billingDataSourceOptions(configFrom(config)),
          }),
        ]
      : []),
    // `esg_admin_ro`, for `admin-readonly.ts` (task 67.3). HTTP only: the worker serves no console,
    // and holding the BYPASSRLS credential where nothing reads through it would be a credential
    // with no caller — the secrets split's rule.
    ...(mode === APP_MODE.HTTP
      ? [
          TypeOrmModule.forRootAsync({
            name: ADMIN_READONLY_DATA_SOURCE,
            inject: [ConfigService],
            useFactory: (config: ConfigService<AppConfig, true>) =>
              adminReadOnlyDataSourceOptions(configFrom(config)),
          }),
        ]
      : []),
  ],
})
export class PersistenceModule {}

/**
 * `ConfigService.get` is the accessor the house rule names, and the option factories take the
 * whole `AppConfig` — so this is the one adapter between them, rather than each factory taking a
 * `ConfigService` and coupling `data-source.ts` to Nest.
 */
function configFrom(config: ConfigService<AppConfig, true>): AppConfig {
  return {
    mode: config.get('mode', { infer: true }),
    port: config.get('port', { infer: true }),
    billingEnabled: config.get('billingEnabled', { infer: true }),
    database: config.get('database', { infer: true }),
    redis: config.get('redis', { infer: true }),
    metrics: config.get('metrics', { infer: true }),
    auth: config.get('auth', { infer: true }),
    secrets: config.get('secrets', { infer: true }),
    notification: config.get('notification', { infer: true }),
    admin: config.get('admin', { infer: true }),
    email: config.get('email', { infer: true }),
    support: config.get('support', { infer: true }),
    scanner: config.get('scanner', { infer: true }),
    addressSearch: config.get('addressSearch', { infer: true }),
    map: config.get('map', { infer: true }),
    renderer: config.get('renderer', { infer: true }),
    objectStorage: config.get('objectStorage', { infer: true }),
    web: config.get('web', { infer: true }),
  };
}
