/**
 * Where the platform's status lives in the configuration store (task 233; `architecture.md` §12.5.6's task-233 row
 * (2)) — seeded from `config/seed/platform-status.global.json`, the loader folding the dash into an underscore. **One
 * scope, `global`**: the platform has one status, published in every language at once.
 */
export const PLATFORM_STATUS_CONFIG_KIND = 'platform_status';

export const PLATFORM_STATUS_CONFIG_SCOPE = 'global';

/**
 * The longest message the store admits in one language, in characters — a card's sentence or two (row (3)). The DTO's
 * cost bound and the publication rule both read it.
 */
export const PLATFORM_STATUS_MESSAGE_MAX_LENGTH = 500;
