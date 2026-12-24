/**
 * The api e2e suites that run alone, after the rest have run two at a time (task 268; `architecture.md` §12.5.6's
 * task-268 row). **A suite runs alone when it touches something global that another suite also reads or writes**, by
 * one of four mechanisms, found on 7 Dec 2026 when two workers first ran the suite:
 *
 * - **DDL** — `ALTER TABLE … NO FORCE` inside a transaction, directly or through a helper in `support/`. It takes the
 *   table's strongest lock mid-test, and a plain insert in the other worker deadlocked on it (`report-migration-guard`).
 * - **A configuration publication** — a rule set, a factor set, a provider, a category, the operator: every other suite
 *   reads the store, and `validation`'s publication deadlocked against another.
 * - **A delete with no `WHERE`, or a truncate** — every suite's rows go, a throttle's window among them: three suites
 *   emptied `identity.auth_attempt` and two others' sixth attempts were not refused (found by task 268's first run).
 * - **A worker job or an assertion over every organization's rows** — a sweep, a purge, the outbox dispatcher, the
 *   renderer's processes, a timing budget, every session the database holds — which sees or disturbs whatever the
 *   other worker is writing.
 *
 * **The first three are found by `run-e2e.mjs` from the files themselves, and so is the fourth's one marked case**, a
 * read of `pg_stat_activity`; a suite they find that is not named here fails the run before anything starts, so a new
 * suite cannot slip into the parallel pass by being forgotten. The rest of the fourth has no marker a reader could
 * trust, so each entry here carries its reason. A global table one suite alone touches — the help centre's readings,
 * votes and chips — stays in the parallel pass: nothing else reads it.
 */
export const SUITES_RUN_ALONE = {
  // DDL, directly.
  'append-only': 'DDL',
  calculator: 'DDL; publishes and reverts a factor set',
  'configuration-publication': 'DDL; publishes',
  'configuration-revisions': 'DDL; publishes',
  'configuration-store': 'DDL; publishes',
  'content-console': 'DDL; publishes',
  'disclosure-value': 'DDL',
  'factor-set-notice': 'DDL; publishes a factor set',
  'factor-sets': 'DDL; publishes',
  'golden-reports': 'DDL',
  'maximum-population': 'DDL; times NFR-39 and NFR-40, which another worker would slow',
  metering: 'DDL; counts a period',
  'migration-run': 'DDL; publishes',
  'migration-data-steps': 'DDL',
  'monitoring-access': "DDL, to write openings no role may write yet; runs the night's relationship expiry",
  'notification-retention': 'DDL; runs the global purge',
  'partition-upkeep': 'DDL; makes and cuts partitions of every append-only store',
  'pdf-export': "DDL; counts the shared renderer's browser processes",
  'requester-erasure': 'DDL, to prove the scan of columns naming a person finds a new one',
  'schema-invariants': 'DDL',
  'taxonomy-console': 'DDL; publishes',
  'tenant-isolation': 'DDL',
  'xlsx-export': 'DDL',
  'rules-reach': "DDL; publishes thresholds; counts every organization's open reports",
  // DDL, through `support/notification-store.ts`'s cleanups.
  'notification-address-notices': 'DDL through deleteNoticesAbout',
  'notification-centre': 'DDL through deleteNotificationsOf',
  'notification-dispatch': 'DDL through deleteNotificationsOf; publishes',
  'notification-store': 'DDL through deleteNotificationsOf',
  'password-reset': 'DDL through deleteNoticesAbout',
  registration: 'DDL through deleteNoticesAbout',
  'report-notices': "DDL through deleteNotificationsOf; runs the day's sweep over every open period",
  'report-reminder': 'DDL through deleteNotificationsOf',
  // A configuration publication.
  'energy-worksheet': 'publishes and reverts a factor set, and publishes the worksheet as the worker',
  'activity-revision': "publishes the revision of Moldova's classifier in force",
  'account-setup': 'publishes an identity provider',
  'admin-identity-providers': 'publishes an identity provider',
  'admin-legal-controller': 'publishes the platform operator',
  'admin-notification-categories': 'publishes a category',
  content: 'publishes help content',
  'export-history': 'publishes the offered locales',
  'notification-categories': 'publishes and reverts a category',
  organizations: "publishes Moldova's legal forms",
  'platform-status': "publishes the platform's status",
  'provider-link': 'publishes an identity provider',
  'rules-console': 'publishes a rule family',
  'social-auth': 'publishes an identity provider',
  'support-requests': 'publishes the support channel',
  'threshold-notice': 'publishes thresholds',
  validation: 'publishes a rule set',
  wizard: 'publishes the applicability rules',
  // A delete with no `WHERE`, or a truncate: every suite's rows of that table go, a throttle's window among them.
  'cookie-choice': 'empties every throttle window (identity.auth_attempt)',
  'field-change-audit': 'asserts an unscoped erase of the change trail is refused, which would empty it were it not',
  'legal-acceptance': 'empties every throttle window (identity.auth_attempt)',
  'route-matrix': 'empties every throttle window (identity.auth_attempt)',
  // A worker job, or an assertion over every organization's rows.
  'entrypoint-boot': "boots the worker, whose dispatcher and schedule take any suite's outbox rows",
  'lapsed-account-sweep': 'runs the global account sweep',
  outbox: "dispatches and names every undispatched row, any suite's",
  'outbox-prune': "dispatches every undispatched row, and prunes the old ones, any suite's",
  'report-deletion': "reads the sweeps' unbound directory",
  'tenant-context': "counts every api connection idle in a transaction, the other worker's among them",
};
