/**
 * `@easyesg/ui` — the design system (design_spec.md §11).
 *
 * Task 20 ships the first slice of the §11.5 inventory: the primitives, form controls,
 * feedback and archetype the identity screens (S-01, S-02) instantiate. The build order stays
 * `design/IMPLEMENTATION_PLAN.md`'s; the rest of Phase 1 lands with the screens that need it.
 *
 * Three rules that hold from the first component:
 *
 * - **Tier discipline (UX-78).** Components read tier 3 component tokens, and tier 2 semantic
 *   roles where no tier 3 token exists. A component that reads a tier 1 variable — `--pine-*`,
 *   `--slate-*`, `--space-*` excepted for layout, `--radius-*` — is a defect.
 * - **Swappability (UX-79).** Re-skinning edits tier 1 only. Components never change.
 * - **State completeness (UX-8, UX-90).** Every component documents its applicable §8.1 states
 *   in its docblock before any instance is designed. An undefined state is a defect.
 *
 * And one boundary: **this package owns no text and no router.** Every string arrives
 * localized as a prop (no internal identifier may reach a screen), and navigation arrives as
 * the app's own anchors through slots/render props — `ui-is-presentational` enforces the
 * dependency direction, these APIs are what make it workable.
 */

// primitives
export { BrandMark } from './primitives/brand-mark';
// The vocabularies come from their own directive-free modules, never through the client
// component: a re-export from a `'use client'` module is still a client reference, so a
// Server Component reading one gets `undefined`. See `primitives/button-vocabulary.ts`.
export {
  BUTTON_TONE,
  BUTTON_VARIANT,
  type ButtonTone,
  type ButtonVariant,
} from './primitives/button-vocabulary';
export { Button, type ButtonProps } from './primitives/button';
export { keepFocus } from './primitives/keep-focus';
export { Panel } from './primitives/panel';
export { ProviderButton, type ProviderButtonProps } from './primitives/provider-button';
export { Skeleton, type SkeletonProps } from './primitives/skeleton';
// Directly, never through `skeleton.tsx` — a re-export routed through a component module is still
// a client reference the day that module gains a directive.
export { SKELETON_SHAPE, type SkeletonShape } from './primitives/skeleton-vocabulary';
export { Badge, type BadgeProps } from './primitives/badge';
export { BADGE_TONE, type BadgeTone } from './primitives/badge-vocabulary';
export { Spinner } from './primitives/spinner';
export { TextLink, type TextLinkProps } from './primitives/text-link';

export {
  FOCUS_MEASURE,
  FocusColumn,
  type FocusColumnProps,
  type FocusMeasure,
} from './archetypes/focus-column';

// form controls
export { FormErrorSummary, type FormErrorSummaryItem, type FormErrorSummaryProps } from './form/form-error-summary';
export {
  DisclosureField,
  FIELD_TONE,
  type DisclosureFieldProps,
  type FieldTone,
} from './disclosure/disclosure-field';
export { FieldColumns } from './disclosure/field-columns';
export { COLUMNS_OF, type ColumnsOf } from './disclosure/field-columns-vocabulary';
export { CodeField, type CodeFieldProps } from './form/code-field';
export { Checkbox, type CheckboxProps } from './form/checkbox';
export { DateField, type DateFieldProps } from './form/date-field';
// Task 286, the design review's form parts. Each vocabulary directly from its own module, per the rule above.
export { Switch, type SwitchProps } from './form/switch';
export { SearchField, type SearchFieldProps } from './form/search-field';
export { PhoneField, type PhoneFieldProps } from './form/phone-field';
export { phoneCountries, type PhoneCountry } from './form/phone-countries';
export { ChoiceCards, type ChoiceCardOption, type ChoiceCardsProps } from './form/choice-cards';
export { CHOICE_ICON, type ChoiceIcon } from './form/choice-cards-vocabulary';
export { TickTiles, type TickTileOption, type TickTilesProps } from './form/tick-tiles';
export { ReadOnlyValue, type ReadOnlyValueProps } from './form/read-only-value';
export { READ_ONLY_KIND, type ReadOnlyKind } from './form/read-only-value-vocabulary';
export { Combobox, type ComboboxOption, type ComboboxProps } from './form/combobox';
export {
  RecordSection,
  RecordShell,
  type RecordSectionProps,
  type RecordShellProps,
} from './archetypes/record-shell';
// 28 Sep 2026: the Record's card form — the S-13 record artboard's one surface, foot bar and side column.
export {
  RecordCard,
  type RecordCardProps,
} from './archetypes/record-card';
// Task 288: the card form's side column, its two-to-a-row fields, and where its foot stands.
export { RECORD_FOOT, type RecordFoot } from './archetypes/record-foot-vocabulary';
export {
  RecordAside,
  RecordAsideSection,
  type RecordAsideProps,
  type RecordAsideSectionProps,
} from './archetypes/record-aside';
export { RecordFields, RecordFieldHelp } from './archetypes/record-fields';
// 30 Sep 2026: the heading with its way back, out of `RecordCard` — S-14's Index and Record take S-13's conventions.
export { PageHeading, type PageBack, type PageHeadingProps } from './archetypes/page-heading';
export { WizardShell, type WizardShellProps } from './archetypes/wizard-shell';
// 30 Sep 2026 (task 179.1): S-07 drawn as its artboards — the bar, the step list's groups and rows, and the list below
// `wide`. The states are exported from their directive-free module, the package's rule for a vocabulary.
export { WizardBar, type WizardBarProps } from './archetypes/wizard-bar';
export { WizardModuleGroup, type WizardModuleGroupProps } from './archetypes/wizard-module-group';
export { WizardModuleItem, type WizardModuleItemProps } from './archetypes/wizard-module-item';
export {
  WizardModuleSwitcher,
  type WizardModuleSwitcherProps,
  type WizardSwitcherStep,
} from './archetypes/wizard-module-switcher';
export { WIZARD_STEP_STATE, type WizardStepState } from './archetypes/wizard-step-vocabulary';
export { ContentShell, type ContentShellProps } from './archetypes/content-shell';
export { ContentSection, type ContentSectionProps } from './archetypes/content-section';
export {
  ContentContents,
  type ContentContentsProps,
  type ContentContentsSection,
} from './archetypes/content-contents';
export { ContentPeers, type ContentPeer, type ContentPeersProps } from './archetypes/content-peers';
export { ContentWide } from './archetypes/content-wide';
export { DocumentShell, type DocumentShellProps } from './archetypes/document-shell';
export { DocumentPages, type DocumentPage, type DocumentPageGroup } from './archetypes/document-pages';
export { DocumentFrame } from './archetypes/document-frame';
export { framedDocumentOf } from './archetypes/framed-document';

export { PasswordField, type PasswordFieldProps } from './form/password-field';
export { Select, type SelectOption, type SelectProps } from './form/select';
export { RadioGroup, type RadioGroupProps, type RadioOption } from './form/radio-group';
// A part rather than an inventory entry: S-04's list, an app component, draws its own answers around it.
export { RadioMark } from './form/radio-mark';
// The same, for A-05's sections (task 295): a console component draws the rows around it.
export { CheckboxMark } from './form/checkbox-mark';
export { SegmentedControl, type SegmentedControlProps, type SegmentedOption } from './form/segmented-control';
export { RequirementList, type RequirementItem, type RequirementListProps } from './form/requirement-list';
export { TextField, type TextFieldProps } from './form/text-field';
export { NumberWithUnit, type NumberWithUnitProps } from './form/number-with-unit';
export { UnitLabel } from './form/unit-label';
export { Fieldset, type FieldsetProps } from './form/fieldset';
export { FileUpload, type FileUploadProps } from './form/file-upload';
export { TextArea, type TextAreaProps } from './form/text-area';
export { TEXT_AREA_LABEL, type TextAreaLabel } from './form/text-area-vocabulary';

// feedback
export { Banner, type BannerProps } from './feedback/banner';
export { Callout, type CalloutProps } from './feedback/callout';
export { CALLOUT_INTENT, type CalloutIntent } from './feedback/callout-vocabulary';
export {
  ConsequenceDialogue,
  type ConsequenceDialogueProps,
} from './feedback/consequence-dialogue';
export { EmptyState, type EmptyStateProps } from './feedback/empty-state';
export { ExpiringCallout, type ExpiringCalloutProps } from './feedback/expiring-callout';
export { useDismissible } from './feedback/use-dismissible';
export { useReturnFocus } from './feedback/use-return-focus';
// Task 170: a record or a form over a list, and its measure's vocabulary — directly, per the rule above.
export { Dialog, type DialogProps } from './feedback/dialog';
export { DIALOG_SIZE, type DialogSize } from './feedback/dialog-vocabulary';

// navigation
export {
  AccountMenu,
  type AccountMenuProps,
  type AccountMenuSection,
} from './navigation/account-menu';
export {
  type AccountMenuChoice,
  type AccountMenuItem,
  type AccountMenuLinks,
  type AccountMenuRowData,
} from './navigation/account-menu-row';
// Directly from the directive-free module, never through the component's (the vocabulary trap).
export {
  ACCOUNT_MENU_ICON,
  ACCOUNT_MENU_ROW,
  type AccountMenuIcon,
  type AccountMenuRowKind,
} from './navigation/account-menu-vocabulary';
export { GlobalBar, type GlobalBarProps } from './navigation/global-bar';
// Task 83.2: the band's organization region, made the control it was drawn as.
export {
  OrganizationSwitcher,
  type OrganizationSwitcherItem,
  type OrganizationSwitcherProps,
} from './navigation/organization-switcher';
export { SWITCHER_TONE, type SwitcherTone } from './navigation/language-switcher-vocabulary';
export {
  LanguageSwitcher,
  type LanguageSwitcherProps,
  type SwitcherLocale,
} from './navigation/language-switcher';
export { Pagination, type PaginationProps } from './navigation/pagination';
export { SkipLink } from './navigation/skip-link';
export { MAIN_CONTENT_ID } from './navigation/skip-link-vocabulary';
export { DEFAULT_PAGE_SIZE, PAGE_SIZES, readPageSize, toPageSize, type PageSize } from './navigation/page-size';
export {
  WorkspaceNav,
  type WorkspaceNavItem,
  type WorkspaceNavItemState,
  type WorkspaceNavProps,
} from './navigation/workspace-nav';
export { ChromeDrawer, type ChromeDrawerProps } from './navigation/chrome-drawer';
// Task 173: a section the reader's role may not open — the band, the drawer and `apps/web`'s account rail draw it.
export { LockedNavEntry, type LockedNavEntryProps } from './navigation/locked-nav-entry';
export { NotificationBell, type NotificationBellProps } from './navigation/notification-bell';
// 28 Sep 2026: the way back from a record to the section it lies beneath — S-13's record first.
export { Breadcrumb, type BreadcrumbProps, type BreadcrumbStep } from './navigation/breadcrumb';
// Task 286: the way back and the trail on one bar, and a sequence the reader does not walk freely.
export { BackBar, type BackBarProps } from './navigation/back-bar';
export { Stepper, type StepperProps, type StepperStep } from './navigation/stepper';
// Task 67.1: the console's side navigation, and the Global bar's tone that draws the console's band.
export { ConsoleNav } from './navigation/console-nav';
export {
  type ConsoleNavIcon,
  type ConsoleNavItem,
  type ConsoleNavItemState,
  type ConsoleNavProps,
  type ConsoleNavSection,
  type ConsoleSidebarProps,
} from './navigation/console-nav-types';
// Task 170: the console navigation below `wide`, and a row's own actions behind ⋯.
export { ConsoleDrawer, type ConsoleDrawerProps } from './navigation/console-drawer';
export {
  OverflowMenu,
  type OverflowMenuItem,
  type OverflowMenuProps,
} from './navigation/overflow-menu';
export { GLOBAL_BAR_TONE, type GlobalBarTone } from './navigation/global-bar-vocabulary';
// 30 Sep 2026 (task 179.1): the square arrow out of `PageHeading`, now also the wizard's bar's way out.
export { BackArrow, type BackArrowProps } from './navigation/back-arrow';
export { type NavLinkComponent } from './navigation/nav-link';
export { ViewTabs, type ViewTab } from './navigation/view-tabs';
export { ARIA_CURRENT, type AriaCurrent } from './navigation/nav-link-vocabulary';

// Data display — §11.5
export {
  COLUMN_ALIGN,
  COLUMN_SIZE,
  SORT_DIRECTION,
  TABLE_CAPTION,
  type ColumnAlign,
  type ColumnSize,
  type SortDirection,
  type TableCaption,
} from './data-display/data-table-vocabulary';
export {
  DataTable,
  nextSort,
  type DataTableColumn,
  type DataTableProps,
  type DataTableSort,
} from './data-display/data-table';
// Task 286: the design review's list — the toolbar, the card and the row's actions.
export { ListCard, ListCardMessage, type ListCardProps } from './data-display/list-card';
export { ListToolbar, type ListToolbarProps } from './data-display/list-toolbar';
export { RowActions, type RowActionsProps } from './data-display/row-actions';
export { RowControl, type RowControlProps } from './data-display/row-control';
export { StatusChip, type StatusChipProps } from './data-display/status-chip';
export { STATUS_MEANING, type StatusMeaning } from './data-display/status-chip-vocabulary';
// Task 286: §11.5's Key figure.
export {
  FigureTile,
  type FigureComparison,
  type FigureTileProps,
} from './data-display/figure-tile';
export { FIGURE_TREND, type FigureTrend } from './data-display/figure-tile-vocabulary';
// Task 143's inventory addition: the QR symbol beside the secret it encodes, and its loading arm.
export { EnrolmentCode, type EnrolmentCodeProps } from './data-display/enrolment-code';
export {
  EnrolmentCodeLoading,
  type EnrolmentCodeLoadingProps,
} from './data-display/enrolment-code-loading';
export { EnrolmentKey, type EnrolmentKeyProps } from './data-display/enrolment-key';
export { EnrolmentSymbol, type EnrolmentSymbolProps } from './data-display/enrolment-symbol';

// archetypes
export { FocusShell, type FocusShellProps } from './archetypes/focus-shell';
export {
  IndexShell,
  type IndexPage,
  type IndexShellProps,
} from './archetypes/index-shell';

/**
 * Domain components — §11.5's own table, the ones that carry the product. `version-pin-indicator`
 * is the first; the folder held nothing but a `.gitkeep` until task 32.1.1.
 */
export {
  ReportingPeriodPicker,
  periodRangeIsOrdered,
  reportingPeriodFieldIds,
  type ReportingPeriodPickerProps,
  type ReportingPeriodValue,
} from './domain/reporting-period-picker';
export {
  VERSION_PIN_STANDING,
  type VersionPinStanding,
} from './domain/version-pin-indicator-vocabulary';
export {
  VersionPinIndicator,
  type VersionPinIndicatorProps,
} from './domain/version-pin-indicator';
export { VersionPins, type VersionPinsProps } from './domain/version-pins';
export {
  SAVE_STATE,
  SaveStateIndicator,
  type SaveState,
  type SaveStateIndicatorProps,
} from './domain/save-state-indicator';
// §6.10's two, added by task 142: the counter beside an action and the gate after a refused one.
export { USAGE_STANDING, type UsageStanding } from './domain/usage-counter-vocabulary';
export { UsageCounter, type UsageCounterProps } from './domain/usage-counter';
export {
  EntitlementGate,
  meterExtent,
  type EntitlementGateProps,
} from './domain/entitlement-gate';
// S-08's parts and §11.5's completeness meter (task 42.2) — the panel's frame, a module's group, a finding, where the
// panel is docked and the count that stands in for it below `wide`.
export { CompletenessMeter, type CompletenessMeterProps } from './domain/completeness-meter';
export { FINDING_WEIGHT, type FindingWeight } from './domain/validation-vocabulary';
export { ValidationPanel, type ValidationPanelProps } from './domain/validation-panel';
export { ValidationGroup, type ValidationGroupProps } from './domain/validation-group';
export { ValidationFinding, type ValidationFindingProps } from './domain/validation-finding';
export { ValidationDock } from './domain/validation-dock';
export { ValidationCountBar, type ValidationCountBarProps } from './domain/validation-count-bar';
