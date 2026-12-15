import type { Messages } from 'use-intl';
import accounts from '~/messages/ro/accounts.json';
import consoleWords from '~/messages/ro/console.json';
import content from '~/messages/ro/content.json';
import dataRequests from '~/messages/ro/data-requests.json';
import helpSearches from '~/messages/ro/help-searches.json';
import identityProviders from '~/messages/ro/identity-providers.json';
import legalController from '~/messages/ro/legal-controller.json';
import metrics from '~/messages/ro/metrics.json';
import names from '~/messages/ro/names.json';
import notificationCategories from '~/messages/ro/notification-categories.json';
import organizations from '~/messages/ro/organizations.json';
import platformStatus from '~/messages/ro/platform-status.json';
import rules from '~/messages/ro/rules.json';
import supportAccess from '~/messages/ro/support-access.json';
import supportRequests from '~/messages/ro/support-requests.json';
import taxonomy from '~/messages/ro/taxonomy.json';

/**
 * The console's whole catalogue, for a spec to render a part of a screen with — **and for nothing that ships**, whose
 * words come from its route (task 277.2). Typed as the catalogue is, so a word file added to one is added to the other;
 * `screen-words.spec.ts` holds both to the directory.
 */
export const ro: Messages = {
  ...consoleWords,
  platform: {
    accounts,
    content,
    dataRequests,
    helpSearches,
    identityProviders,
    legalController,
    metrics,
    names,
    notificationCategories,
    organizations,
    platformStatus,
    rules,
    supportAccess,
    supportRequests,
    taxonomy,
  },
};
