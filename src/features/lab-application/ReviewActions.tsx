'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { approveLabApplicationBodySchema, rejectLabApplicationBodySchema, type LabApplication } from '@/contract';
import { Button, Field, FormError, Modal, Textarea, useToast } from '@/components/ui';
import { applyApiError, contractResolver, textOrNull } from '@/lib/forms';
import { useReviewLabApplication } from './hooks';

interface NoteValues {
  note: string;
}

const approveResolver = contractResolver(approveLabApplicationBodySchema, (values: NoteValues) => ({
  note: textOrNull(values.note) ?? undefined,
}));
const rejectResolver = contractResolver(rejectLabApplicationBodySchema, (values: NoteValues) => ({ note: values.note }));

function ReviewModal({
  application,
  decision,
  onClose,
}: {
  application: LabApplication;
  decision: 'approve' | 'reject';
  onClose: () => void;
}) {
  const { toast } = useToast();
  const review = useReviewLabApplication();
  const [formError, setFormError] = useState<string | null>(null);
  const approve = decision === 'approve';
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ resolver: approve ? approveResolver : rejectResolver, defaultValues: { note: '' } });

  const submit = handleSubmit((body) => {
    setFormError(null);
    review.mutate(
      approve
        ? { id: application.id, decision: 'approve', note: body.note }
        : { id: application.id, decision: 'reject', note: body.note ?? '' },
      {
        onSuccess: () => {
          toast(
            approve
              ? `${application.labName} approved. An onboarding email was sent to ${application.email}.`
              : `Application from ${application.labName} rejected`,
          );
          onClose();
        },
        onError: (error) => setFormError(applyApiError(error, setError, ['note'])),
      },
    );
  });

  return (
    <Modal
      open
      onClose={onClose}
      onSubmit={submit}
      title={approve ? `Approve ${application.labName}?` : `Reject ${application.labName}?`}
      footer={
        <>
          <Button onClick={onClose} disabled={review.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant={approve ? 'primary' : 'danger'} disabled={review.isPending}>
            {review.isPending ? 'Saving…' : approve ? 'Approve and onboard' : 'Reject application'}
          </Button>
        </>
      }
    >
      <p className="mb-[14px] text-[14px] text-muted">
        {approve
          ? `This creates the lab and emails ${application.email} that it is onboarded, with a link to sign in. The lab becomes bookable once it has added a priced test.`
          : `The note is emailed to ${application.email}.`}
      </p>
      <Field
        label={approve ? 'Note' : 'Reason for rejecting'}
        optional={approve}
        hint={approve ? 'Kept with the application.' : undefined}
        error={errors.note?.message}
      >
        <Textarea rows={3} {...register('note')} />
      </Field>
      <FormError>{formError}</FormError>
    </Modal>
  );
}

/** Approve and Reject for a pending application, each confirmed in a dialog. */
export function ReviewActions({ application, size = 'sm' }: { application: LabApplication; size?: 'sm' | 'md' }) {
  const [decision, setDecision] = useState<'approve' | 'reject' | null>(null);
  if (application.status !== 'pending') return null;
  return (
    <>
      <Button variant="primary" size={size} onClick={() => setDecision('approve')}>
        Approve
      </Button>
      <Button variant="danger" size={size} onClick={() => setDecision('reject')}>
        Reject
      </Button>
      {decision ? <ReviewModal application={application} decision={decision} onClose={() => setDecision(null)} /> : null}
    </>
  );
}
