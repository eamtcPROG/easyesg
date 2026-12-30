/**
 * `@easyesg/validation` — the rule interpreter.
 *
 * Shared between `apps/api` and `apps/web` (architecture.md §9.8): the wizard shows validation inline as the user
 * types (FR-40) and the api evaluates authoritatively when asked — an explicit run, an export request, a notice's
 * schedule (182/26). **One rule interpreter, two execution sites, no drift** — reimplementing the rules client-side
 * for responsiveness is the failure this package exists to prevent, and a corpus run in both runtimes is the proof
 * (task 40.3).
 *
 * The rules themselves are versioned configuration, not code (AD-4, D-G): a rule set is data in a closed set of kinds,
 * each rule naming its verdict and a message key whose wording ships in the catalogues (§12.5.6's task-40 row). The
 * verdicts are FR-40's; `OK` is the absence of a finding, and a value row's own state carries answers only —
 * `nil_return` and `not_available` among them — never a verdict (182/17).
 *
 * Beside the interpreter, the package holds the **password policy** (OQ-51) — moved here in task 20, for the same
 * one-implementation-two-sites reason. See `password-policy.ts`.
 */
export {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  evaluatePasswordPolicy,
  passwordMeetsPolicy,
  type PasswordPolicyVerdict,
} from './password-policy.js';

/**
 * And FR-16's entity identifiers (task 29.2) — for the same reason again: S-15 validates inline as
 * the Administrator types, the API re-validates in the request that persists, and FR-107's billing
 * fiscal code will be a third caller in a context that shares no code with `core`.
 */
export {
  validateIdno,
  validateLei,
  idnoIsValid,
  leiIsValid,
  type IdentifierVerdict,
} from './entity-identifier.js';

/**
 * And FR-9's name parts (task 185, 182/6): registration, setup and S-27 refuse a part with no visible character in the
 * api, and the three screens say so inline — one verdict, for the same reason again.
 */
export { namePartIsPresent, presentNamePart } from './name-part.js';

/**
 * And how long a text answer or a not-available reason may be (task 259): the api refuses an over-long value and S-07
 * says so at the field, against the one bound the EFRAG template's cell sets.
 */
export { ANSWER_MAX_LENGTH, answerIsTooLong } from './answer-length.js';
export {
  SUPPORT_ATTACHMENTS_REFUSAL,
  SUPPORT_ATTACHMENT_ACCEPT,
  SUPPORT_ATTACHMENT_KIND,
  SUPPORT_ATTACHMENT_MAX_BYTES,
  SUPPORT_ATTACHMENT_MAX_FILES,
  SUPPORT_ATTACHMENT_MEDIA_TYPE,
  SUPPORT_ATTACHMENT_NAME_MAX_LENGTH,
  SUPPORT_ATTACHMENT_SIZE_UNIT,
  isSupportAttachmentKind,
  supportAttachmentKindOf,
  supportAttachmentSize,
  supportAttachmentsRefusal,
  type SupportAttachmentKind,
  type SupportAttachmentSizeUnit,
  type SupportAttachmentsRefusal,
} from './support-attachment.js';

/** The rule definition (task 40.1): the vocabulary a rule set is written in, and the reader that admits one. */
export {
  ADMITTED_VERDICTS,
  CONDITION_KIND,
  RELATION,
  RULE_KIND,
  type AnswerCondition,
  type Condition,
  type ConditionKind,
  type ExclusiveRule,
  type FieldSelector,
  type MemberCondition,
  type RangeRule,
  type Relation,
  type RequiredAnyRule,
  type RequiredRule,
  type RowCompleteRule,
  type Rule,
  type RuleKind,
  type RuleSet,
  type SumPart,
  type SumRule,
  type UrlRule,
  type YearOverYearRule,
  elementsOf,
  isConditionKind,
  isRelation,
  isRuleKind,
  selectsMembers,
  takesCondition,
} from './rules/rule-definition.js';
export {
  RULE_PROBLEM,
  RULE_SET_READ,
  readRuleSet,
  type RuleProblem,
  type RuleProblemCode,
  type RuleSetReading,
} from './rules/read-rule-set.js';

/** The interpreter (task 40.2): answers in, findings out, and the one verdict a field shows. */
export { evaluateRules, type RuleEvaluation } from './rules/evaluate-rules.js';
export type { FieldAddress, FieldValue } from './rules/field-value.js';
/**
 * **What an answer is** (task 41.2; 182/17): a value in a column, or a declaration of not available. Since a row's state
 * holds answers only, a cleared field is a row holding nothing in state `ok` — so whether a row is answered is read
 * from its content, by this one predicate, in the api's readers and the interpreter alike.
 */
export { isAnswered, isDeclaredUnavailable } from './rules/field-value.js';
/**
 * **The fields a reporting entity's record answers** (task 210): read into a run beside the report's answers, so a rule
 * requires the entity's IDNO as it requires an answer, and a finding on one leads to the record rather than to a step.
 */
export { ENTITY_FIELD, isEntityField, type EntityField } from './rules/entity-field.js';
/**
 * **The values a computed figure is worked out from, as fields** (task 254): read into a run beside the report's
 * answers, so a rule requires an input on its own box rather than on the figure the platform computes.
 */
export { derivationInputField, inputKeyOf, isDerivationInputField } from './rules/derivation-input-field.js';
export type { Finding } from './rules/finding.js';
/** A finding's message: three parts by construction — NFR-79's, each a leaf under the rule's key (task 42). */
export {
  FINDING_MESSAGE_PART,
  FINDING_MESSAGE_PARTS,
  findingMessagePartKey,
  wordsFindingMessage,
  type FindingMessagePart,
} from './rules/finding-message.js';
/** What a finding of each kind quotes, so a message is offered only to a rule that fills it (task 295). */
export { FINDING_PARAMS, fillsMessage } from './rules/finding-params.js';
/** The countries a site may be in, one list for the record's field and the report's (task 316). */
export { SITE_COUNTRY_CODES } from './site-country.js';
export { VERDICT, VERDICT_SEVERITY, mostSevereVerdict, type Verdict } from './rules/verdict.js';
