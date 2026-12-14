import type accounts from '~/messages/ro/accounts.json';
import type consoleWords from '~/messages/ro/console.json';
import type content from '~/messages/ro/content.json';
import type dataRequests from '~/messages/ro/data-requests.json';
import type helpSearches from '~/messages/ro/help-searches.json';
import type identityProviders from '~/messages/ro/identity-providers.json';
import type legalController from '~/messages/ro/legal-controller.json';
import type metrics from '~/messages/ro/metrics.json';
import type names from '~/messages/ro/names.json';
import type notificationCategories from '~/messages/ro/notification-categories.json';
import type organizations from '~/messages/ro/organizations.json';
import type platformStatus from '~/messages/ro/platform-status.json';
import type rules from '~/messages/ro/rules.json';
import type supportAccess from '~/messages/ro/support-access.json';
import type supportRequests from '~/messages/ro/support-requests.json';
import type taxonomy from '~/messages/ro/taxonomy.json';
import type { formats } from '~/i18n/formats';

/**
 * Typed message keys and formats for the console.
 *
 * The console ships one catalogue (architecture.md OQ-42), so Romanian defines the key space
 * outright and there is no parity gate here to catch a typo from the other direction — which
 * makes this declaration the *only* thing standing between a mistyped key and a blank on screen.
 * UX-97 forbids a visible "missing translation" marker, so the failure is silent by design.
 *
 * **One catalogue in a file per screen, typed whole** (task 277.2; §12.5.6's task-277 row (5)): each screen's words load
 * with its route, and a key is checked against all of them. What the type cannot see is a screen naming words its route
 * does not provide, which `src/test/screen-words.spec.ts` reads from the source.
 *
 * `use-intl` is `next-intl`'s core and takes the same `AppConfig` augmentation, which is the
 * point of pinning the two to one version (§12.1): one message syntax, one `Formats` shape,
 * one way to type them.
 */
declare module 'use-intl' {
  interface AppConfig {
    Messages: typeof consoleWords & {
      platform: {
        accounts: typeof accounts;
        content: typeof content;
        dataRequests: typeof dataRequests;
        helpSearches: typeof helpSearches;
        identityProviders: typeof identityProviders;
        legalController: typeof legalController;
        metrics: typeof metrics;
        names: typeof names;
        notificationCategories: typeof notificationCategories;
        organizations: typeof organizations;
        platformStatus: typeof platformStatus;
        rules: typeof rules;
        supportAccess: typeof supportAccess;
        supportRequests: typeof supportRequests;
        taxonomy: typeof taxonomy;
      };
    };
    Formats: typeof formats;
    Locale: import('@easyesg/i18n').Locale;
  }
}
