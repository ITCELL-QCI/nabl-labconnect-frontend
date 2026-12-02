'use client';

import { useState } from 'react';
import type { LabProfile } from '@/contract';
import { Button, FileUpload, FormError, Panel, PanelBody, PanelHeader, useToast } from '@/components/ui';
import { FileRow } from '@/features/files/FileRow';
import { errorMessage } from '@/lib/forms';
import { useSetRequestForm } from './hooks';

/** The lab's own test request PDF: buyers download it, fill it in and upload it with a booking. */
export function RequestFormPanel({ profile }: { profile: LabProfile }) {
  const { toast } = useToast();
  const setRequestForm = useSetRequestForm();
  const [file, setFile] = useState<File | null>(null);
  const current = profile.requestForm;
  const busy = setRequestForm.isPending;

  const save = (next: File | null) =>
    setRequestForm.mutate(next, {
      onSuccess: () => {
        setFile(null);
        toast(next ? 'Request form saved' : 'Request form removed');
      },
    });

  return (
    <Panel>
      <PanelHeader>
        <h2 className="flex-1">Test request form</h2>
      </PanelHeader>
      <PanelBody className="grid gap-3">
        <p className="text-[14px] text-muted">
          Your own request form as a PDF. Buyers download it from your lab page, fill it in and upload it with the
          booking. One form per lab.
        </p>
        {current ? (
          <FileRow
            file={current}
            label="Current form"
            actions={
              <Button size="sm" variant="danger" disabled={busy} onClick={() => save(null)}>
                Remove
              </Button>
            }
          />
        ) : null}
        <FileUpload value={file} onChange={setFile} disabled={busy} />
        {file ? (
          <div>
            <Button variant="primary" disabled={busy} onClick={() => save(file)}>
              {busy ? 'Uploading…' : current ? 'Replace the current form' : 'Save as request form'}
            </Button>
          </div>
        ) : null}
        <FormError className="mt-0">{setRequestForm.isError ? errorMessage(setRequestForm.error) : null}</FormError>
      </PanelBody>
    </Panel>
  );
}
