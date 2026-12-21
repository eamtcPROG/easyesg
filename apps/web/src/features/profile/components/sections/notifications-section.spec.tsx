import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { useForm, useWatch } from 'react-hook-form';
import { describe, expect, it } from 'vitest';
import {
  NOTIFICATION_CATEGORY,
  NOTIFICATION_CHANNEL,
  type AccountProfile,
  type NotificationCategoryKey,
  type NotificationPreferences,
} from '@easyesg/contracts';
import ro from '@/messages/ro.json';
import { toFields, type ProfileFields } from '../../tools/profile-fields';
import { NotificationsSection } from './notifications-section';

/**
 * S-27's two grids (task 289). What a browser journey sees with one account's categories is one shape of them; what is
 * pinned here is the rest — a category that travels on one channel, one an operator made optional that this screen has
 * no line for, and that a box writes the switch of its own row and column rather than its neighbour's.
 */
const words = ro.profile.notifications;
const PROFILE: AccountProfile = {
  email: 'ana@example.md',
  givenName: 'Ana',
  familyName: 'Rusu',
  displayName: 'Ana Rusu',
  monogram: 'AR',
  jobTitle: null,
  phone: null,
  locale: 'ro',
  emailLocale: 'ro',
  exportLocale: 'ro',
};

const { IN_APP, EMAIL } = NOTIFICATION_CHANNEL;
const category = (input: {
  key: NotificationCategoryKey;
  name: string;
  mandatory: boolean;
  channels: readonly (typeof IN_APP | typeof EMAIL)[];
}): NotificationPreferences['categories'][number] => ({
  categoryKey: input.key,
  categoryName: input.name,
  mandatory: input.mandatory,
  channels: input.channels.map((channel) => ({ channel, enabled: true })),
});

/** Mixed on purpose: the api answers by its own order, and the screen draws what may be switched off first. */
const PREFERENCES: NotificationPreferences = {
  categories: [
    category({ key: NOTIFICATION_CATEGORY.INVITATION, name: 'Invitații', mandatory: true, channels: [EMAIL] }),
    category({ key: NOTIFICATION_CATEGORY.MANUAL_REMINDER, name: 'Mementouri', mandatory: false, channels: [IN_APP, EMAIL] }),
    category({ key: NOTIFICATION_CATEGORY.EXPORT_FINISHED, name: 'Exporturi', mandatory: false, channels: [IN_APP] }),
    category({ key: NOTIFICATION_CATEGORY.PASSWORD_RESET, name: 'Resetare', mandatory: false, channels: [IN_APP, EMAIL] }),
  ],
};

function Section({ onChange }: { readonly onChange?: (fields: ProfileFields) => void }) {
  const { control } = useForm<ProfileFields>({
    defaultValues: toFields({ profile: PROFILE, preferences: PREFERENCES }),
  });
  const fields = useWatch({ control }) as ProfileFields;
  onChange?.(fields);
  return <NotificationsSection control={control} preferences={PREFERENCES} />;
}

const draw = (onChange?: (fields: ProfileFields) => void) =>
  render(
    <NextIntlClientProvider locale="ro" messages={{ profile: ro.profile }}>
      <Section onChange={onChange} />
    </NextIntlClientProvider>,
  );

const chosen = () => screen.getByRole('table', { name: words.chosen.caption });
const always = () => screen.getByRole('table', { name: words.always.caption });
const names = (table: HTMLElement) =>
  within(table)
    .getAllByRole('rowheader')
    .map((header) => header.textContent);

describe('NotificationsSection', () => {
  it('draws what may be switched off first, each with what it sends, and then what may not', () => {
    draw();

    expect(names(chosen())).toEqual([
      `Mementouri${words.about.manual_reminder}`,
      `Exporturi${words.about.export_finished}`,
      // Made optional by an operator, and not a category this screen has a line for: its name alone.
      'Resetare',
    ]);
    expect(names(always())).toEqual(['Invitații']);
    // Why, once — not on every row.
    expect(screen.getAllByText(words.always.reason)).toHaveLength(1);
    expect(within(always()).queryByRole('checkbox')).toBeNull();
  });

  it('says in words where a notice arrives, and draws no box for a channel it does not travel on', () => {
    draw();

    const invitation = within(always()).getByRole('row', { name: /Invitații/u });
    expect(within(invitation).getAllByRole('cell').map((cell) => cell.textContent)).toEqual([
      words.always.notSent,
      words.always.sent,
    ]);
    const exports = within(chosen()).getByRole('row', { name: /Exporturi/u });
    expect(within(exports).getAllByRole('checkbox')).toHaveLength(1);
    expect(within(exports).getByText(words.always.notSent)).toBeInTheDocument();
  });

  it('names each box by its row and its column, and writes that switch and no other', async () => {
    const user = userEvent.setup();
    let fields: ProfileFields | undefined;
    draw((next) => {
      fields = next;
    });

    await user.click(screen.getByRole('checkbox', { name: 'Mementouri — Prin e-mail' }));

    expect(fields?.switches.filter((each) => !each.enabled)).toEqual([
      { categoryKey: NOTIFICATION_CATEGORY.MANUAL_REMINDER, channel: EMAIL, enabled: false },
    ]);
  });
});
