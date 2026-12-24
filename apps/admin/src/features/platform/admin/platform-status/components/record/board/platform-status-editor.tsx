import type { PlatformStatusRecord, PublishPlatformStatusRequest } from '@easyesg/contracts';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { platformStatusFieldsOf, type PlatformStatusFields } from '../../../tools/platform-status-fields';
import { PlatformStatusPreview } from '../beside/platform-status-preview';
import { PlatformStatusPublished } from '../beside/platform-status-published';
import { PlatformStatusForm } from '../form/platform-status-form';

/**
 * A-24's two columns (task 294; `design_spec.md` §5.2 A-24): the form, and beside it what a reader will see as the form
 * stands and what is published now — beneath the form where the frame has no room for both.
 *
 * **It holds the form's fields and draws none of them**, because two of its parts read them: the form that edits them and
 * the preview that shows them. Each subscribes to what it draws, so a letter typed redraws its field and the preview.
 *
 * **What a publication does is said beside what is published now, and the form's button is described by it**, so the id
 * the two agree on is this file's.
 */
export function PlatformStatusEditor({
  record,
  pending,
  onSave,
}: {
  readonly record: PlatformStatusRecord;
  readonly pending: boolean;
  readonly onSave: (request: PublishPlatformStatusRequest) => void;
}) {
  const effectId = useId();
  const form = useForm<PlatformStatusFields>({ mode: 'onTouched', defaultValues: platformStatusFieldsOf(record) });

  return (
    // The form takes what the column beside it leaves, and the column's own width decides when it no longer fits.
    <div className="flex flex-wrap items-start gap-[var(--space-7)]">
      <div className="min-w-0 flex-[999_1_35rem]">
        <PlatformStatusForm form={form} record={record} pending={pending} effectId={effectId} onSave={onSave} />
      </div>
      <div className="flex min-w-0 flex-[1_1_20rem] flex-col gap-[var(--space-7)]">
        <PlatformStatusPreview control={form.control} />
        <PlatformStatusPublished record={record} effectId={effectId} />
      </div>
    </div>
  );
}
