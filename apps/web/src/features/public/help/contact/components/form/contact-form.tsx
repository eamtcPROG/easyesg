'use client';

import { API_OUTCOME, administersOrganization, type HelpArticleSummary } from '@easyesg/contracts';
import { LOCALES, type Locale } from '@easyesg/i18n';
import { BUTTON_VARIANT, Button, Callout } from '@easyesg/ui';
import { FormSelect, FormSummary, FormTextArea, FormTextField } from '@easyesg/ui/forms';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { failureNotice, type Notice } from '@/lib/notice';
import { supportDraftSlot } from '@/client/support-draft/support-draft-store';
import { sendSupportRequestWithFiles } from '@/client/support-request/send-support-request';
import { submitSupportRequestAction } from '../../actions/actions';
import type { ContactReport } from '../../tools/contact-reports';
import { contactRequestOf, looksLikeEmail, type ContactFields } from '../../tools/contact-request';
import type { KnownReader } from '../../tools/known-reader';
import { ContactSent } from '../sent/contact-sent';
import { CONTACT_MESSAGES } from '../shared/contact-messages';
import styles from '../shared/contact.module.css';
import { AccessChoice } from './access-choice';
import { AttachFiles, NO_ATTACHED_FILES, type AttachedFiles } from './attach-files';
import { DraftNote } from './draft-note';
import { KnownFacts } from './known-facts';
import { ReportChoice } from './report-choice';
import { TopicChoice } from './topic-choice';
import { useSupportDraft } from './use-support-draft';
import { WhileYouWrite } from './while-you-write';

/** The api's cost bounds (`SubmitSupportRequestDto`), restated so a reader meets them before sending. */
const QUESTION_MAX = 5000;
const NAME_MAX = 200;

/** What became of a send — one value, so the form never holds a reference and a refusal at once. File-internal. */
const CONTACT_OUTCOME = { SENT: 'sent', REFUSED: 'refused' } as const;

type Outcome =
  | {
      readonly kind: typeof CONTACT_OUTCOME.SENT;
      readonly reference: string;
      readonly copiedTo: string;
      /** Whether files went with it, which the sent state says are being checked. */
      readonly withFiles: boolean;
      /** Whether support was let into the named report with it (task 238), which the sent state says. */
      readonly grantedAccess: boolean;
    }
  | { readonly kind: typeof CONTACT_OUTCOME.REFUSED; readonly notice: Notice };

/**
 * S-34 — UC-182's form (tasks 77.4, 227; FR-212; `design_spec.md` S-34, as artboard 04 draws it). **A visitor gives a
 * name and an address; a signed-in reader is shown what travels instead** (UX-109's Redundant Entry), handed by the
 * route as `reader`, never read here. The topic, drawn as six choices, decides only who reads it first, and the reply
 * comes in the language chosen, which starts from the page's. **The card's foot says where it goes** — support's
 * mailbox, read with no session (`architecture.md` §12.5.6's task-227 row (4)), left unnamed where it could not be read —
 * beside the one primary action.
 *
 * **Since task 236** (`architecture.md` §12.5.6's task-236 row) a member names a report and a section, preselected as the
 * route chose; what travels is set out under *Sent with your message* for every sender; *While you write* matches the
 * library beside the question; and the fields are kept in the browser as they change and by *Save as draft*, read back
 * when the page opens and cleared once the request is sent.
 *
 * **Since task 237 a member may attach files** (`architecture.md` §12.5.6's task-237 row): up to five, 20 MB together,
 * each judged by its bytes at the control as the api judges it; with files held the request goes from the browser as
 * multipart through the session's pass-through rather than through the Server Action, and the files are not kept in the
 * draft — a file is the reader's to choose again.
 *
 * **Since task 238 an Organization Administrator may let support open the named report** (`architecture.md` §12.5.6's
 * task-238 row (5)), read-only for 24 hours, by a switch beneath the question — on where S-32's *Grant temporary access*
 * opened the form, never kept in the draft.
 *
 * **Sent, it gives way to the reference** (S-34's `ready — sent`): the form is gone, so it cannot be sent twice by a
 * second press; a refusal stays above the form with the api's own words, and the fields keep what was typed.
 */
export function ContactForm({
  reader,
  locale,
  address,
  reports,
  preselected,
  browser,
  articles,
  origin,
  startsGranting,
}: {
  readonly reader: KnownReader | null;
  readonly locale: Locale;
  /** Support's mailbox, or `null` where it could not be read. */
  readonly address: string | null;
  /** The reports a member may name — none for a visitor. */
  readonly reports: readonly ContactReport[];
  /** The report and section the form starts from, `''` for none. */
  readonly preselected: Pick<ContactFields, 'report' | 'module'>;
  /** The route's summary of the browser, or `null`. */
  readonly browser: string | null;
  /** The library, in the interface's language, which *While you write* matches. */
  readonly articles: readonly HelpArticleSummary[];
  /** Where the help was opened from, which an article's link carries on. */
  readonly origin: string | null;
  /** Whether support access starts on — the reader came by S-32's *Grant temporary access* (task 238). */
  readonly startsGranting: boolean;
}) {
  const t = useTranslations(CONTACT_MESSAGES);
  const tLocales = useTranslations(`${CONTACT_MESSAGES}.replyLocale.options`);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [pending, startTransition] = useTransition();
  const [attached, setAttached] = useState<AttachedFiles>(NO_ATTACHED_FILES);
  // An Organization Administrator's alone to give (task 238); held apart from the fields so the draft never keeps it.
  const mayGrantAccess = administersOrganization(reader?.role);
  const [granting, setGranting] = useState(startsGranting);
  const { control, handleSubmit, getValues, setValue, reset, subscribe } = useForm<ContactFields>({
    mode: 'onTouched',
    defaultValues: { topic: '', question: '', replyLocale: locale, name: '', email: '', ...preselected },
  });
  const draft = useSupportDraft({
    subscribe,
    getValues,
    reset,
    slot: supportDraftSlot(reader?.accountId ?? null),
    reports,
    startedIn: locale,
  });

  if (outcome?.kind === CONTACT_OUTCOME.SENT) {
    return (
      <div className={styles.fields}>
        <ContactSent
          reference={outcome.reference}
          copiedTo={outcome.copiedTo}
          withFiles={outcome.withFiles}
          grantedAccess={outcome.grantedAccess}
        />
      </div>
    );
  }

  const submit = handleSubmit((fields) => {
    const request = contactRequestOf({ fields, signedIn: reader !== null, browser, grantAccess: mayGrantAccess && granting });
    if (request === null) return;
    const copiedTo = reader?.email ?? fields.email.trim();
    const files = reader === null ? [] : attached.held.map((held) => held.file);
    startTransition(async () => {
      const answer =
        files.length === 0
          ? await answerOrUnreachable(submitSupportRequestAction(request))
          : await sendSupportRequestWithFiles({ request, files, locale });
      if (answer.status === API_OUTCOME.Ok) {
        draft.forget();
        setOutcome({
          kind: CONTACT_OUTCOME.SENT,
          reference: answer.value.reference,
          copiedTo,
          withFiles: files.length > 0,
          grantedAccess: request.grantSupportAccess === true,
        });
        return;
      }
      setOutcome({
        kind: CONTACT_OUTCOME.REFUSED,
        notice: failureNotice({ outcome: answer, unreachable: { title: t('unreachable.title'), body: t('unreachable.body') } }),
      });
    });
  });

  return (
    <form method="post" noValidate className={styles.form} onSubmit={(event) => void submit(event)}>
      <div className={styles.fields}>
        {outcome?.kind === CONTACT_OUTCOME.REFUSED ? (
          <Callout intent={outcome.notice.intent} title={outcome.notice.title} action={null}>
            {outcome.notice.body}
          </Callout>
        ) : null}
        <FormSummary control={control} title={t('summaryTitle')} />

        <DraftNote standing={draft.standing} />

        <TopicChoice control={control} />

        {reader === null ? null : (
          <ReportChoice control={control} reports={reports} getValues={getValues} setValue={setValue} />
        )}

        <div className={styles.row}>
          {reader === null ? (
            <>
              <div className={styles.rowField}>
                <FormTextField
                  control={control}
                  name="name"
                  label={t('name.label')}
                  autoComplete="name"
                  rules={{
                    required: t('name.missing'),
                    validate: (value) => value.trim() !== '' || t('name.missing'),
                    maxLength: { value: NAME_MAX, message: t('name.tooLong') },
                  }}
                />
              </div>
              <div className={styles.rowField}>
                <FormTextField
                  control={control}
                  name="email"
                  type="email"
                  label={t('email.label')}
                  autoComplete="email"
                  rules={{
                    required: t('email.missing'),
                    validate: (value) => looksLikeEmail(value) || t('email.invalid'),
                  }}
                />
              </div>
            </>
          ) : null}
          <div className={styles.reply}>
            <FormSelect
              control={control}
              name="replyLocale"
              label={t('replyLocale.label')}
              help={t('replyLocale.help')}
              options={LOCALES.map((code) => ({ value: code, label: tLocales(code) }))}
            />
          </div>
        </div>

        <div className={styles.questionRow}>
          <div className={styles.question}>
            <FormTextArea
              control={control}
              name="question"
              label={t('question.label')}
              help={`${t('question.help')} ${t('draft.autosaved')}`}
              rows={7}
              rules={{
                required: t('question.missing'),
                validate: (value) => value.trim() !== '' || t('question.missing'),
                maxLength: { value: QUESTION_MAX, message: t('question.tooLong') },
              }}
            />
            {reader === null ? null : <AttachFiles attached={attached} update={setAttached} />}
          </div>
          <WhileYouWrite control={control} articles={articles} locale={locale} origin={origin} />
        </div>

        {mayGrantAccess ? (
          <AccessChoice control={control} reports={reports} granting={granting} onChange={setGranting} />
        ) : null}

        <KnownFacts control={control} reader={reader} reports={reports} locale={locale} browser={browser} />
      </div>

      <div className={styles.foot}>
        <p className={styles.footNote}>
          {address === null ? t('promise') : `${t('sentTo', { address })} ${t('promise')}`}
        </p>
        <div className={styles.footActions}>
          <Button type="button" variant={BUTTON_VARIANT.SUBTLE} onClick={draft.save}>
            {t('draft.save')}
          </Button>
          <Button type="submit" busy={pending}>
            {t('submit')}
          </Button>
        </div>
      </div>
    </form>
  );
}
