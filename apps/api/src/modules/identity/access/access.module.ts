import { Module, type Provider } from '@nestjs/common';
import configuration, { APP_MODE } from '@api/config/configuration';
import { ENTITLEMENT_PORT, type EntitlementPort } from '@api/contracts/entitlement.port';
import { AccessStoreRepository } from '@api/infrastructure/persistence/identity/access-store.repository';
import { AccessController } from './controllers/access.controller';
import { ACCESS_STORE, type AccessStore } from './interfaces/access-store.interface';
import { AccessService } from './services/access.service';
import { ListAccess } from './use-cases/list-access.use-case';
import { ReadSeatConsumption } from './use-cases/read-seat-consumption.use-case';

/**
 * `identity/access` — FR-56, UC-59 (task 131), and what a seat is (task 142; since task 54.2 counted against the
 * plan's `org.seats.max`).
 *
 * **A module of its own rather than a second controller on `membership`.** Its subject is the
 * *union* of two collections, which is neither module's aggregate: putting it in `membership` would
 * make that module read `identity.invitation`, and putting it in `invitation` the reverse. Both are
 * the cross-aggregate reach `modules/*` boundaries exist to prevent. A read model spanning two
 * aggregates is its own responsibility (S in SOLID, as §5.2 draws it).
 *
 * It owns **no writes and no tables**. Every action a row offers belongs to the collection it came
 * from, and this module's store issues `SELECT` and nothing else.
 *
 * **A seat is a row of this union**, so its key, its refusals and what they read of a decision live here
 * (`constants/seat.constants.ts`, `errors/seat.errors.ts`, `domain/seat-refusal.ts`), and `identity/invitation`
 * — whose issue and acceptance are the gates — imports those files. The ceiling is `ENTITLEMENT_PORT`'s, which
 * `billing/entitlement` provides application-wide (task 54.2); this module provides nothing for it any more.
 *
 * Wired as its siblings are: the use cases carry no `@Injectable()` — `domain-free-of-frameworks`
 * forbids a NestJS import in `use-cases/` — so they have no constructor metadata for Nest to read and
 * are constructed by `useFactory` naming their tokens.
 *
 * **Nothing here is registered on the worker.** The outbox routes no job to a read model, and no
 * worker path invites or accepts.
 */
const { mode } = configuration();

const httpProviders: Provider[] = [
  AccessService,
  { provide: ACCESS_STORE, useClass: AccessStoreRepository },
  {
    provide: ListAccess,
    inject: [ACCESS_STORE],
    useFactory: (store: AccessStore) => new ListAccess(store),
  },
  {
    provide: ReadSeatConsumption,
    inject: [ACCESS_STORE, ENTITLEMENT_PORT],
    useFactory: (store: AccessStore, entitlement: EntitlementPort) => new ReadSeatConsumption(store, entitlement),
  },
];

@Module({
  controllers: mode === APP_MODE.WORKER ? [] : [AccessController],
  providers: mode === APP_MODE.WORKER ? [] : httpProviders,
})
export class AccessModule {}
