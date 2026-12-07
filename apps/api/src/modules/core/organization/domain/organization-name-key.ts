import { SOURCE_LOCALE, searchFolded } from '@easyesg/i18n';

/**
 * An organization's name as a monitor's request compares it (task 245; FR-215; §12.5.6's task-245 row (1)): marks
 * stripped, case and runs of space ignored — the help centre's search folding, in Romanian, so *Agro-Nord SRL* typed as
 * *agro-nord  srl* names the same organization and *Ștefan* typed as *Stefan* does too.
 *
 * **One spelling for both moments**: the request folds the typed name and each candidate's, and stores the typed one's
 * key on a waiting request; a founding or a rename folds the organization's new name and binds the waiting requests
 * holding the same key. Two foldings would be two answers to *is this the same name*.
 */
export const organizationNameKey = (name: string): string => searchFolded({ text: name, locale: SOURCE_LOCALE });
