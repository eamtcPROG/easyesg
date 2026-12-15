import type ro from '@/messages/ro.json';
import type sharedRo from '@easyesg/i18n/catalogues/ro.json';
import type { formats } from '@/i18n/formats';

/**
 * Typed message keys and formats.
 *
 * Romanian is the source locale (NFR-23), so it defines the key space: `en.json` and `ru.json`
 * are translations of it, never extensions of it. A key that exists only in a translation is a
 * mistake, and deriving the type from `ro.json` is what makes it one — `messages.parity.spec.ts`
 * catches the same drift from the other direction at test time.
 *
 * The point of this file is that `useTranslations('chrome.nope')` fails `pnpm typecheck` rather
 * than rendering nothing. UX-97 forbids a visible "missing translation" marker, so a wrong key
 * is invisible at runtime by design — which is exactly why it has to be caught before runtime.
 */
declare module 'next-intl' {
  interface AppConfig {
    // The `validation` and `vocabulary` namespaces are the shared catalogue's, read beside this app's own (tasks 42.1,
    // 84), and so is `reportModules`, the export's module names (task 74.3), and `derivationInputNames`, the names the
    // PDF prints an input under (task 80.3), and `clientBoard`, S-42's columns and states as its workbook words them
    // (task 118.3), and `calculatorWords`, the factor set's sources, units and scopes as the energy worksheet names them
    // (task 266) — `server/messages/messages.ts` says why.
    Messages: typeof ro &
      Pick<typeof sharedRo, 'validation' | 'vocabulary'> & {
        reportModules: typeof sharedRo.core.export.document.modules;
        derivationInputNames: typeof sharedRo.core.export.document.inputs;
        clientBoard: typeof sharedRo.core.advisor.board;
        calculatorWords: typeof sharedRo.core.calculator.words;
      };
    Formats: typeof formats;
    Locale: import('@easyesg/i18n').Locale;
  }
}
