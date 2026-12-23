import type { DecimalFormatter } from '@easyesg/i18n';
import { createFormatter } from 'use-intl';
import { formats } from '~/i18n/formats';

/** The console's own formatter, for the specs of what reads a typed number: the marks are the format's, not a guess. */
export const ROMANIAN: DecimalFormatter = createFormatter({ locale: 'ro', formats, timeZone: 'UTC' });
