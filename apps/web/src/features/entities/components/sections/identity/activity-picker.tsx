'use client';

import { Combobox, type ComboboxOption } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { unstable_rethrow } from 'next/navigation';
import { useEffect, useReducer, useRef, useTransition } from 'react';
import type { NaceCodeMatch } from '@easyesg/contracts';
import { searchActivityCodesAction } from '../../../actions/actions';
import { acceptClearSuccessors, replaceActivity } from '../../../tools/activity-revision';
import {
  ACTIVITY_SEARCH_EVENT,
  INITIAL_ACTIVITY_SEARCH,
  activitySearchReducer,
  asksForActivities,
  isSearching,
  offeredActivities,
} from '../../../tools/activity-search-state';
import { ENTITY_RECORD_MESSAGES } from '../../shared/entity-messages';
import styles from '../../styles/entities.module.css';
import { ActivityList } from './activity-list';
import { ActivityReview } from './activity-review';

/**
 * FR-17's *NACE code(s)* — the classifier's Combobox composed into a list (task 30.4.3).
 *
 * **A screen's arrangement of a control, not a second control.** §11.5 lists Multi-select as its
 * own entry and it stays unbuilt: what an entity needs is *add one, see what you have, remove one*,
 * which is a Combobox plus a list, and building a multi-select to hold three codes would ship an
 * inventory entry whose only consumer already has a simpler answer.
 *
 * **The first focus offers ten classes before anything is typed** (project owner, 28 Sep 2026), which the record read
 * with the page — so the list is there at once, and a reader who does not know what to type sees what the classifier
 * holds. **Typing searches through a Server Action, debounced here**: every keystroke would otherwise be a request
 * against a classifier of a thousand entries; 250 ms is short enough that the list feels attached to the typing and long enough
 * that a word costs one request rather than seven. Which answer is shown is `tools/activity-search-state.ts`'s — the
 * latest search's, never a slower earlier one's.
 *
 * **The list says which of three things a search came to**: still out, matched nothing, or could not be made. A failure
 * is said in the list and nowhere else, since the reader is still typing into the control it is about.
 *
 * **Chosen codes are removed from the offered set.** Adding a code twice is not an error the API
 * would refuse — it would simply store a duplicate — so the control makes it unrepresentable
 * instead of refusing it afterwards.
 *
 * **An old code's replacement is one more change to the list** (task 297; `tools/activity-revision.ts`), taken through
 * `ActivityReview`'s one press or a row's own choice, and it removes the control that was pressed — so the list takes
 * focus once the change is drawn.
 *
 * **Its words are its own** (task 158), from the record's `identity` keys, which `IdentitySection`
 * used to resolve and pass in as a `labels` object.
 */
export interface ActivityPickerProps {
  /** The codes the entity holds, each with its name in its own revision and what it became where that is no longer in force. */
  readonly chosen: readonly NaceCodeMatch[];
  /** What the list offers before anything is typed. */
  readonly suggestions: readonly NaceCodeMatch[];
  readonly onChange: (chosen: readonly NaceCodeMatch[]) => void;
}

const DEBOUNCE_MS = 250;

/**
 * The search, with a call that never came back read as one that failed: a browser that lost its connection rejects, and
 * a rejection left to the transition takes the page down with what the reader had not saved. A redirect rejects too —
 * the session has ended — and that one is Next's to act on.
 *
 * **Wider than `answerOrUnreachable` on purpose**: a save that broke on the server must not read as one that never
 * arrived, while a search that broke, however it broke, is only a search to try again.
 */
const searchActivities = (query: string): Promise<readonly NaceCodeMatch[] | null> =>
  searchActivityCodesAction(query).catch((error: unknown) => {
    unstable_rethrow(error);
    return null;
  });

export function ActivityPicker({ chosen, suggestions, onChange }: ActivityPickerProps) {
  const t = useTranslations(`${ENTITY_RECORD_MESSAGES}.identity`);
  const [state, dispatch] = useReducer(activitySearchReducer, INITIAL_ACTIVITY_SEARCH);
  const [, startSearch] = useTransition();
  // Refs, not state: neither is drawn, and a timer or a counter in state re-renders the picker to hold a number.
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const asked = useRef(0);
  const list = useRef<HTMLUListElement>(null);
  const replaced = useRef(false);

  // A search still waiting to leave when the record unmounts has nobody to answer.
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  // After the commit that drew the replacement: until then the control pressed is still there, and a menu closing hands
  // focus back to its own trigger.
  useEffect(() => {
    if (!replaced.current) return;
    replaced.current = false;
    list.current?.focus();
  }, [chosen]);

  const replace = (activities: readonly NaceCodeMatch[]): void => {
    replaced.current = true;
    onChange(activities);
  };

  const search = (query: string): void => {
    asked.current += 1;
    const number = asked.current;
    dispatch({ kind: ACTIVITY_SEARCH_EVENT.TYPED, query, asked: number });
    if (timer.current) clearTimeout(timer.current);
    // Nothing typed is the suggestions, which are already here.
    if (!asksForActivities(query)) return;
    timer.current = setTimeout(() => {
      startSearch(async () => {
        const matches = await searchActivities(query);
        dispatch({ kind: ACTIVITY_SEARCH_EVENT.ANSWERED, asked: number, matches });
      });
    }, DEBOUNCE_MS);
  };

  const searching = isSearching(state);
  const answer = state.results === null ? t('activityUnavailable') : t('activityEmpty');
  const offered = offeredActivities({ state, suggestions, chosen });
  const options: ComboboxOption[] = offered.map((match) => ({
    value: match.key,
    label: match.label,
    description: match.code,
  }));

  return (
    <div className={styles.activityPicker}>
      <Combobox
        label={t('activity')}
        help={t('activityHelp')}
        placeholder={t('activityPlaceholder')}
        promptLabel={t('activityPrompt')}
        // While the first answer to a query is out there is nothing to show yet, and *no activity matches* would be a
        // verdict on a search that has not come back.
        emptyLabel={searching ? t('activitySearching') : answer}
        loadingLabel={t('activitySearching')}
        loading={searching}
        options={options}
        // Never holds a value: choosing ADDS to the list below and clears the box, which is what
        // makes this a picker for a set rather than a select with a stale-looking answer in it.
        value=""
        onValueChange={(key) => {
          const match = offered.find((option) => option.key === key);
          if (match) onChange([...chosen, match]);
          // The box was given the option's label a moment ago, which asked for a search nobody typed: choosing empties
          // the box here, and a choice has the last word on it.
          if (timer.current) clearTimeout(timer.current);
          asked.current += 1;
          dispatch({ kind: ACTIVITY_SEARCH_EVENT.CHOSEN, asked: asked.current });
        }}
        query={state.query}
        onQueryChange={search}
      />

      <ActivityReview activities={chosen} onAcceptAction={() => replace(acceptClearSuccessors(chosen))} />
      <ActivityList
        ref={list}
        activities={chosen}
        onReplaceAction={(replacement) => replace(replaceActivity({ activities: chosen, ...replacement }))}
        onRemoveAction={(key) => onChange(chosen.filter((held) => held.key !== key))}
      />
    </div>
  );
}
