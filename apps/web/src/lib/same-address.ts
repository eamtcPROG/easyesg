/**
 * Whether two email addresses are one account's. **Case-insensitively**, as the api compares them (`emailIdentityKey`)
 * and as `account_email_key` means identity: a screen that disagreed would offer to switch to the account already held.
 *
 * One declaration since task 308, which was about to write the comparison a third and a fourth time.
 */
export const isSameAddress = (one: string, other: string): boolean => one.toLowerCase() === other.toLowerCase();
