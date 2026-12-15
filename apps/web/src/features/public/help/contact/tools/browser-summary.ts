/**
 * The browser a request was written in, as S-34 shows it and support reads it (task 236; `architecture.md` §12.5.6's
 * task-236 row (2)) — its name, its major version and the operating system, `Chrome 141 · Windows`, the artboard's line.
 * **Read from the User-Agent by the route and kept nowhere else**: the summary is what travels, never the header,
 * NFR-30's minimisation. `null` where nothing is recognised — the fact is left out rather than guessed.
 */

/** The api's bound on what it keeps (`SUPPORT_BROWSER_MAX_LENGTH`). */
const SUMMARY_MAX = 120;

/** Most specific first: Edge and Opera say *Chrome* too, and Chrome says *Safari*. */
const BROWSERS: readonly { readonly name: string; readonly pattern: RegExp }[] = [
  { name: 'Edge', pattern: /\bEdg(?:e|A|iOS)?\/(\d+)/u },
  { name: 'Opera', pattern: /\bOPR\/(\d+)/u },
  { name: 'Samsung Internet', pattern: /\bSamsungBrowser\/(\d+)/u },
  { name: 'Firefox', pattern: /\b(?:Firefox|FxiOS)\/(\d+)/u },
  // A headless Chrome is Chrome, and says so as one word.
  { name: 'Chrome', pattern: /(?:\b|(?<=Headless))(?:Chrome|CriOS)\/(\d+)/u },
  { name: 'Safari', pattern: /\bVersion\/(\d+)[^ ]* (?:Mobile\/\S+ )?Safari\//u },
];

/** Mobile before desktop: an iPad says *Mac OS X*, and Android says *Linux*. */
const SYSTEMS: readonly { readonly name: string; readonly pattern: RegExp }[] = [
  { name: 'iOS', pattern: /\b(?:iPhone|iPad|iPod)\b/u },
  { name: 'Android', pattern: /\bAndroid\b/u },
  { name: 'ChromeOS', pattern: /\bCrOS\b/u },
  { name: 'Windows', pattern: /\bWindows\b/u },
  { name: 'macOS', pattern: /\bMac OS X\b/u },
  { name: 'Linux', pattern: /\bLinux\b/u },
];

export const browserSummaryOf = (userAgent: string | null): string | null => {
  if (userAgent === null || userAgent.trim() === '') return null;
  const browser = BROWSERS.map(({ name, pattern }) => ({ name, matched: pattern.exec(userAgent) })).find(
    ({ matched }) => matched !== null,
  );
  const system = SYSTEMS.find(({ pattern }) => pattern.test(userAgent))?.name ?? null;
  const parts = [browser === undefined ? null : `${browser.name} ${browser.matched?.[1] ?? ''}`.trim(), system].filter(
    (part): part is string => part !== null,
  );
  return parts.length === 0 ? null : parts.join(' · ').slice(0, SUMMARY_MAX);
};
