import { LOCALES, type Locale } from '@easyesg/i18n';
import { NOTIFICATION_CATEGORY } from '@api/contracts/notification.port';
import { initialiseCatalogue } from '@api/app/messages/catalogue';
import { EMAIL_MARK } from './email-mark';
import { EMAIL_PALETTE } from './email-palette';
import { EMAIL_REQUIRED_PARTS, readEmailParts } from './email-parts';
import { renderEmail, renderEmailText } from './email-template.renderer';

/** The HTML part's text, its markup dropped and the five entities React writes undone — what a reader sees. */
const visible = (html: string): string =>
  html
    .replace(/<[^>]+>/gu, ' ')
    .replaceAll('&quot;', '"')
    .replaceAll('&#x27;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');

describe('email template rendering (OQ-43; task 225)', () => {
  beforeAll(async () => {
    await initialiseCatalogue();
  });

  const LINK = 'https://easyesg.md/ro/verify?token=abc';
  const REMINDER = { senderName: 'Ana Rusu', entityName: 'Brutăria Lina', fiscalYear: '2026', noteGiven: 'none', note: '' };
  const REPORT_UPDATE = { cause: 'factors', version: '', reach: 'one', setLabel: '2026.1', newSetLabel: '2026.2' };
  const FIELD_LINES = ['B1: Cifra de afaceri și Active', 'B3: Consumul total de energie'];
  const OUTSTANDING = { count: 3, intervalDays: 7, fields: FIELD_LINES };
  const DEADLINE = { dueDate: '30 mai 2027', daysRemaining: 7, started: 'yes', outstanding: 4, source: 'own' };
  const EXPORT_FINISHED = { format: 'pdf', outcome: 'completed' };
  // `senderName` is the reminder's, which the support mail's wording reads too.
  const SUPPORT_REQUEST = {
    reference: 'SR-000042',
    senderEmail: 'ana@exemplu.md',
    senderOrigin: 'organization',
    topic: 'reporting',
    replyLocale: 'ro',
    question: 'Ce cifră introduc în B3?',
    // Task 237: a member's files — a clean one linked, a refused one named alone.
    files: [
      { state: 'clean', name: 'factura.pdf', amount: 1.5, unit: 'mb', link: 'https://app.easyesg.md/mail/attachment/v1~f~1' },
      { state: 'infected', name: 'macro.xls', amount: 12, unit: 'kb' },
    ],
  };
  // Task 121.1: an expiring grant as the firm reads it; `daysRemaining` is the deadline's, which this wording reads too.
  const ADVISOR_RELATIONSHIP = {
    notice: 'expiring',
    side: 'firm',
    firmName: 'Contabil Expert SRL',
    clientName: 'Brutăria Lina SRL',
    hasLastDay: 'yes',
    lastDay: '31 mai 2027',
  };
  // Task 245.1: a monitor's invitation to register, which reads the client's name the advisor's notice reads too.
  const MONITORING_CLIENT_INVITATION = { monitorName: 'Banca Verde SA' };
  // Task 251.1: a report asked of the client, with the monitor's note — the notice's fullest arm. Its year and due date
  // are the deadline's, its client the advisor's. Given to its own wording alone, as the advisor's is: both select on
  // `notice` and `side`, so either spread over the other would leave one category rendering an arm it never sends.
  const MONITORING_RELATIONSHIP = { notice: 'requested', side: 'client', scope: 'comprehensive', hasNote: 'yes', note: 'Până la ședința consiliului.' };
  // Task 251.1: a monitor's due date — the deadline wording's second arm, which names the monitor (`monitorName`, the
  // invitation's), rendered beside the period's own rather than in its place.
  const MONITOR_DEADLINE = { source: 'monitor' };
  const EVERY_PARAM = {
    link: LINK,
    organizationName: 'Brutăria Lina SRL',
    ...REMINDER,
    ...REPORT_UPDATE,
    ...OUTSTANDING,
    ...DEADLINE,
    ...EXPORT_FINISHED,
    ...SUPPORT_REQUEST,
    ...MONITORING_CLIENT_INVITATION,
    // The advisor's client name, which the monitor's notices and invitation read too.
    clientName: ADVISOR_RELATIONSHIP.clientName,
  };
  /** The arms each wording renders beyond `EVERY_PARAM`, each on its own, so no category's selects read another's. */
  const OWN_PARAMS: Readonly<Record<string, Record<string, unknown>>> = {
    [NOTIFICATION_CATEGORY.ADVISOR_RELATIONSHIP]: ADVISOR_RELATIONSHIP,
    [NOTIFICATION_CATEGORY.MONITORING_RELATIONSHIP]: MONITORING_RELATIONSHIP,
  };
  const UNSUBSCRIBE = {
    link: 'https://app.easyesg.md/ro/unsubscribe/v1~abc~def',
    oneClickUrl: 'https://app.easyesg.md/mail/unsubscribe/v1~abc~def',
  };
  const OPERATOR = { name: 'Servicii Complete SRL', address: 'str. Exemplu 1, Chișinău' };

  const WORDINGS = [...Object.values(NOTIFICATION_CATEGORY), 'identity.password_setup'];
  const VARIANTS = [
    ...WORDINGS.map((wording) => [wording, wording, { ...EVERY_PARAM, ...OWN_PARAMS[wording] }] as const),
    [`${NOTIFICATION_CATEGORY.REPORT_DEADLINE} (monitor)`, NOTIFICATION_CATEGORY.REPORT_DEADLINE, { ...EVERY_PARAM, ...MONITOR_DEADLINE }] as const,
  ];
  const EVERY_WORDING = LOCALES.flatMap((locale: Locale) =>
    VARIANTS.map(([label, templateKey, params]) => [locale, label, templateKey, params] as const),
  );

  it.each(EVERY_WORDING)('renders %s %s as a plain part and an HTML part, each carrying the link', (locale, _wording, templateKey, params) => {
    const { subject, text, html } = renderEmail({ locale, templateKey, params });

    expect(subject.trim()).not.toBe('');
    expect(text).toContain(LINK);
    expect(html).toContain(`href="${LINK}"`);
    expect(html.startsWith('<!doctype html>')).toBe(true);
    expect(html).toContain(`lang="${locale}"`);
  });

  it.each(EVERY_WORDING)('says in the plain part of %s %s everything the HTML part says but the card', (locale, _wording, templateKey, params) => {
    const message = { locale, templateKey, params, unsubscribe: UNSUBSCRIBE, operator: OPERATOR };
    const parts = readEmailParts(message);
    const { text, html } = renderEmail(message);
    const said = [
      parts.heading,
      parts.greeting,
      ...parts.intro,
      ...parts.list,
      ...(parts.files === undefined ? [] : [parts.files.title, ...parts.files.rows.map((row) => row.text)]),
      ...(parts.outro === undefined ? [] : [parts.outro]),
      parts.action,
      ...parts.facts,
      ...(parts.note === undefined ? [] : [parts.note.body]),
      parts.reason,
      parts.product,
    ];

    for (const words of said) {
      expect(text).toContain(words);
      expect(visible(html)).toContain(words);
    }
  });

  // A-17's preview composes without drawing the HTML; what it shows must be what the send's plain part says.
  it.each(EVERY_WORDING)('previews %s %s as exactly the plain part the send carries', (locale, _wording, templateKey, params) => {
    const message = { locale, templateKey, params, unsubscribe: UNSUBSCRIBE, operator: OPERATOR };
    const { subject, text } = renderEmail(message);

    expect(renderEmailText(message)).toEqual({ subject, text });
  });

  // UX-66: nothing a reader needs is fetched — no stylesheet, no font, no script, no remote image.
  it.each(EVERY_WORDING)('names nothing external in the HTML part of %s %s, and embeds the mark', (locale, _wording, templateKey, params) => {
    const { html } = renderEmail({ locale, templateKey, params });

    expect(html).not.toMatch(/<link\b|<script\b|<style\b|@import|url\(/iu);
    expect([...html.matchAll(/<img\b[^>]*>/gu)].map(([img]) => img)).toEqual([
      expect.stringContaining(`src="cid:${EMAIL_MARK.contentId}"`),
    ]);
    expect(html).toContain('alt=""');
  });

  // Task 237: support's mail links each clean file and only that; the sender's copy links none.
  it.each(LOCALES)('lists a request’s files in %s, linking only a clean one in support’s mail', (locale) => {
    const support = renderEmail({ locale, templateKey: NOTIFICATION_CATEGORY.SUPPORT_REQUEST, params: EVERY_PARAM });
    const fileLinks = [...support.html.matchAll(/href="(https:\/\/app\.easyesg\.md\/mail\/attachment\/[^"]+)"/gu)];
    expect(fileLinks.map(([, href]) => href)).toEqual(['https://app.easyesg.md/mail/attachment/v1~f~1']);
    expect(support.text).toContain('https://app.easyesg.md/mail/attachment/v1~f~1');
    for (const part of [support.text, visible(support.html)]) {
      expect(part).toContain('factura.pdf');
      expect(part).toContain('macro.xls');
    }

    const files = EVERY_PARAM.files.map(({ link: _link, ...row }) => row);
    const copy = renderEmail({
      locale,
      templateKey: NOTIFICATION_CATEGORY.SUPPORT_REQUEST_COPY,
      params: { ...EVERY_PARAM, files },
    });
    expect(copy.html).not.toContain('/mail/attachment/');
    expect(visible(copy.html)).toContain('macro.xls');
  });

  it('writes a file’s size in the reader’s own decimals', () => {
    const ro = readEmailParts({ locale: 'ro', templateKey: NOTIFICATION_CATEGORY.SUPPORT_REQUEST, params: EVERY_PARAM });
    expect(ro.files?.rows[0].text).toBe('factura.pdf · 1,5 MB');
    const ru = readEmailParts({ locale: 'ru', templateKey: NOTIFICATION_CATEGORY.SUPPORT_REQUEST, params: EVERY_PARAM });
    expect(ru.files?.rows[1].text).toContain('macro.xls');
  });

  const QUOTES = /[„“«»”]/u;
  const NOTE = 'Mai lipsesc datele despre energie.';

  it.each(LOCALES)('writes the reminder in %s with the note only when one was given', (locale) => {
    const reminder = { locale, templateKey: NOTIFICATION_CATEGORY.MANUAL_REMINDER };
    const given = renderEmail({ ...reminder, params: { link: LINK, ...REMINDER, noteGiven: 'given', note: NOTE } });
    const none = renderEmail({ ...reminder, params: { link: LINK, ...REMINDER } });

    expect(given.subject).toContain(REMINDER.senderName);
    for (const part of [given.text, visible(given.html)]) {
      expect(part).toContain(NOTE);
      expect(part).toMatch(QUOTES);
    }
    for (const part of [none.text, visible(none.html)]) expect(part).not.toMatch(QUOTES);
  });

  // AC-11: the note is text a person typed, and reaches the reader as text.
  it('shows a note holding markup as text, never as markup', () => {
    const note = '<script>alert(1)</script><a href="https://evil.example">x</a>';
    const { html } = renderEmail({
      locale: 'en',
      templateKey: NOTIFICATION_CATEGORY.MANUAL_REMINDER,
      params: { link: LINK, ...REMINDER, noteGiven: 'given', note },
    });

    expect(html).not.toContain('<script>');
    expect(html).not.toContain('https://evil.example"');
    expect(html).toContain('&lt;script&gt;');
  });

  it.each(LOCALES)('writes the report update in %s for one report and for several', (locale) => {
    const update = { locale, templateKey: NOTIFICATION_CATEGORY.REPORT_UPDATE };
    const one = renderEmail({ ...update, params: { link: LINK, ...REPORT_UPDATE, entityName: 'Brutăria Lina', fiscalYear: '2026' } });
    // The report's name and year present for several too, so a *several* worded as one would print them below.
    const several = renderEmail({
      ...update,
      params: { link: LINK, ...REPORT_UPDATE, reach: 'several', entityName: 'Brutăria Lina', fiscalYear: '2026' },
    });

    for (const message of [one, several]) {
      expect(message.text).toContain('2026.1');
      expect(message.text).toContain('2026.2');
    }
    expect(one.subject).toContain('Brutăria Lina');
    expect(visible(one.html)).toContain('Brutăria Lina');
    expect(several.subject).not.toContain('Brutăria Lina');
    expect(several.text).not.toContain('Brutăria Lina');
    // The card is left out where its title words to nothing — several reports have no one entity to name.
    expect(visible(several.html)).not.toContain('Brutăria Lina');
  });

  it.each(LOCALES)('lists the outstanding fields in %s one module a row and one a line', (locale) => {
    const { text, html } = renderEmail({
      locale,
      templateKey: NOTIFICATION_CATEGORY.OUTSTANDING_REPORT,
      params: { link: LINK, entityName: 'Brutăria Lina', fiscalYear: '2026', ...OUTSTANDING },
    });

    expect(text).toContain(FIELD_LINES.join('\n'));
    for (const line of FIELD_LINES) expect(html).toMatch(new RegExp(`<td[^>]*>${line}</td>`, 'u'));
    // Not ready to file: the report card's chip in the attention hue.
    expect(html).toContain(EMAIL_PALETTE['--amber-tint']);
  });

  it('draws a failed export in the error hue and a finished one in the success hue', () => {
    const exported = (outcome: string) =>
      renderEmail({
        locale: 'en',
        templateKey: NOTIFICATION_CATEGORY.EXPORT_FINISHED,
        params: { link: LINK, entityName: 'Brutăria Lina', fiscalYear: '2026', format: 'xlsx', outcome },
      }).html;

    expect(exported('failed')).toContain(EMAIL_PALETTE['--crimson-tint']);
    expect(exported('failed')).not.toContain(EMAIL_PALETTE['--pine-50']);
    expect(exported('completed')).toContain(EMAIL_PALETTE['--pine-50']);
    expect(exported('completed')).not.toContain(EMAIL_PALETTE['--crimson-tint']);
  });

  it('draws the inviting organization behind its monogram', () => {
    const { html } = renderEmail({ locale: 'en', templateKey: NOTIFICATION_CATEGORY.INVITATION, params: EVERY_PARAM });

    expect(visible(html)).toMatch(/\bBL\b/u);
    expect(visible(html)).toContain('Brutăria Lina SRL');
  });

  it.each(LOCALES)('carries the unsubscribe in %s in both parts, and only when the message carries one', (locale) => {
    const reminder = { locale, templateKey: NOTIFICATION_CATEGORY.MANUAL_REMINDER, params: { link: LINK, ...REMINDER } };
    const withFooter = renderEmail({ ...reminder, unsubscribe: UNSUBSCRIBE });
    const without = renderEmail(reminder);
    const { unsubscribe } = readEmailParts({ ...reminder, unsubscribe: UNSUBSCRIBE });

    expect(withFooter.text).toContain(UNSUBSCRIBE.link);
    expect(withFooter.html).toContain(`href="${UNSUBSCRIBE.link}"`);
    expect(`${withFooter.text}${withFooter.html}`).not.toContain(UNSUBSCRIBE.oneClickUrl);
    // The footer's own words, absent from the bare message — a renderer adding them to every email, link empty, would
    // leave them there (task 52's close review; the footers never contain the word *unsubscribe*).
    const footerOpening = unsubscribe?.footer.split('\n')[0] ?? '';
    expect(footerOpening.length).toBeGreaterThan(0);
    expect(without.text).not.toContain(footerOpening);
    expect(visible(without.html)).not.toContain(unsubscribe?.label);
    expect(`${without.text}${without.html}`).not.toContain(UNSUBSCRIBE.link);
  });

  // AC-12: an operator that cannot be read leaves the line out, and the message is still rendered.
  it.each(LOCALES)('names the operator in %s in both parts when one is given, and renders without it when not', (locale) => {
    const verification = { locale, templateKey: NOTIFICATION_CATEGORY.EMAIL_VERIFICATION, params: { link: LINK } };
    const named = renderEmail({ ...verification, operator: OPERATOR });
    const unnamed = renderEmail(verification);

    for (const part of [named.text, visible(named.html)]) {
      expect(part).toContain(OPERATOR.name);
      expect(part).toContain(OPERATOR.address);
    }
    expect(`${unnamed.text}${unnamed.html}`).not.toContain(OPERATOR.name);
  });

  it('renders differently per locale, so nothing is falling back to one language', () => {
    const rendered = LOCALES.map((locale: Locale) =>
      renderEmail({ locale, templateKey: NOTIFICATION_CATEGORY.EMAIL_VERIFICATION, params: { link: LINK } }),
    );
    expect(new Set(rendered.map(({ subject }) => subject)).size).toBe(LOCALES.length);
    expect(new Set(rendered.map(({ text }) => text)).size).toBe(LOCALES.length);
  });

  // The wording gate (`notification-wording.spec.ts`) writes this list out, since the boundary rules keep this adapter
  // from it; pinned here as literals, so a part added to or dropped from the renderer is a change to both.
  it('refuses to send without exactly the parts the wording gate asks every template for', () => {
    expect([...EMAIL_REQUIRED_PARTS]).toEqual(['subject', 'preheader', 'heading', 'intro', 'action', 'reason']);
  });

  it('throws rather than sending an email with no subject', () => {
    expect(() => renderEmail({ locale: 'ro', templateKey: 'identity.no_such_template', params: { link: LINK } })).toThrow(
      /no subject in the ro catalogue/u,
    );
  });

  it('throws rather than sending an email with no link to open', () => {
    expect(() =>
      renderEmail({ locale: 'ro', templateKey: NOTIFICATION_CATEGORY.EMAIL_VERIFICATION, params: {} }),
    ).toThrow(/no link/u);
  });

  it('carries no internal identifier into what a person reads', () => {
    const { subject, text, html } = renderEmail({
      locale: 'ro',
      templateKey: NOTIFICATION_CATEGORY.EMAIL_VERIFICATION,
      params: { link: LINK },
    });
    const read = `${subject}\n${text}\n${visible(html)}`;
    // CLAUDE.md names these by shape: no FR-/UC-/NFR-/OQ- identifier, no enum member, no key.
    expect(read).not.toMatch(/\b(FR|UC|NFR|AD|DR|UX|OQ|BR)-\d+/u);
    expect(read).not.toContain(NOTIFICATION_CATEGORY.EMAIL_VERIFICATION);
    expect(read).not.toMatch(/notification\.\w/u);
  });
});
