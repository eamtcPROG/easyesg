import type { UseFormReturn } from 'react-hook-form';
import type { EntityFields } from './entity-fields';

/** What a section that fills its own fields needs of the record's one form (task 316): to read them and to write them. */
export type EntityForm = Pick<UseFormReturn<EntityFields>, 'control' | 'setValue' | 'getValues'>;

/**
 * How a value the reader chose rather than typed is written: it is a change like any other, so the foot says *unsaved
 * changes*, and a field that was refused for what it held before is judged again by what it holds now.
 */
export const CHOSEN = { shouldDirty: true, shouldValidate: true } as const;
