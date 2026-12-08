'use client';

import { useEffect, useRef, useState } from 'react';
import type { FileKind, FileRef, UploadedFile } from '@/contract';
import { Button, FileUpload, type UploadKind } from '@/components/ui';
import { callApi } from '@/lib/api';
import { errorMessage } from '@/lib/forms';
import { FileRow } from './FileRow';
import { uploadFile, useOpenFile } from './hooks';

/** The parts of an upload that later requests and drafts need. */
export const toFileRef = ({ id, kind, name, sizeBytes, contentType }: UploadedFile | FileRef): FileRef => ({
  id,
  kind,
  name,
  sizeBytes,
  contentType,
});

/**
 * Deletes an upload that nothing uses any more. Never fails: a file left behind is deleted by the
 * API's sweep after 30 days.
 */
export function discardUpload(id: string): void {
  void callApi('fileDelete', { params: { id } }).catch(() => undefined);
}

interface UploadedFileInputProps {
  /** What the file is for: the kind it is uploaded as. */
  kind: FileKind;
  value: FileRef | null;
  onChange: (file: FileRef | null) => void;
  kinds?: readonly UploadKind[];
  disabled?: boolean;
  /** Told when an upload starts and ends, so the form can wait for it. */
  onUploading?: (uploading: boolean) => void;
}

/**
 * One file, uploaded as soon as it is picked, so a draft can keep it by id. Shown with Open,
 * Replace and Remove. Replace uploads the new file first and only then deletes the old one;
 * Remove deletes it.
 */
export function UploadedFileInput({ kind, value, onChange, kinds, disabled, onUploading }: UploadedFileInputProps) {
  const [pending, setPending] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const { open, openingId } = useOpenFile();

  const pick = async (file: File | null) => {
    setProblem(null);
    const old = value;
    if (!file) {
      onChange(null);
      if (old) discardUpload(old.id);
      return;
    }
    setPending(file);
    onUploading?.(true);
    try {
      onChange(toFileRef(await uploadFile(kind, file)));
      if (old) discardUpload(old.id);
    } catch (error) {
      setProblem(`“${file.name}” was not uploaded. ${errorMessage(error)}`);
    } finally {
      setPending(null);
      onUploading?.(false);
    }
  };

  const shown = pending ? pending : value ? { name: value.name, size: value.sizeBytes } : null;
  return (
    <div>
      <FileUpload
        value={shown}
        onChange={(file) => void pick(file)}
        kinds={kinds}
        disabled={disabled || pending !== null}
        status={pending ? 'Uploading…' : undefined}
        actions={
          value && !pending ? (
            <Button size="sm" disabled={openingId === value.id} onClick={() => open(value.id)} aria-label={`Open ${value.name}`}>
              {openingId === value.id ? 'Opening…' : 'Open'}
            </Button>
          ) : null
        }
      />
      {problem ? (
        <p role="alert" className="mt-1.5 text-[13px] text-bad">
          {problem}
        </p>
      ) : null}
    </div>
  );
}

interface UploadedFileListProps {
  kind: FileKind;
  value: readonly FileRef[];
  onChange: (files: FileRef[]) => void;
  kinds?: readonly UploadKind[];
  maxFiles?: number;
  disabled?: boolean;
  onUploading?: (uploading: boolean) => void;
}

/** Several files, each uploaded as soon as it is picked; Remove deletes it. */
export function UploadedFileList({ kind, value, onChange, kinds, maxFiles = 10, disabled, onUploading }: UploadedFileListProps) {
  const [pending, setPending] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // The list as it is when an upload ends, which may be after other changes.
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  }, [value]);

  const add = async (file: File | null) => {
    if (!file) return;
    setProblem(null);
    setPending(file);
    onUploading?.(true);
    try {
      const uploaded = toFileRef(await uploadFile(kind, file));
      onChange([...latest.current, uploaded]);
    } catch (error) {
      setProblem(`“${file.name}” was not uploaded. ${errorMessage(error)}`);
    } finally {
      setPending(null);
      onUploading?.(false);
    }
  };

  const remove = (file: FileRef) => {
    onChange(value.filter((f) => f.id !== file.id));
    discardUpload(file.id);
  };

  return (
    <div className="grid gap-2">
      {value.map((file) => (
        <FileRow
          key={file.id}
          file={file}
          actions={
            <Button size="sm" variant="danger" disabled={disabled} aria-label={`Remove ${file.name}`} onClick={() => remove(file)}>
              Remove
            </Button>
          }
        />
      ))}
      {pending ? (
        <FileUpload value={pending} onChange={() => undefined} disabled status="Uploading…" />
      ) : value.length < maxFiles ? (
        <FileUpload value={null} kinds={kinds} disabled={disabled} onChange={(file) => void add(file)} />
      ) : (
        <p className="text-[13px] text-muted">You can add up to {maxFiles} files.</p>
      )}
      {problem ? (
        <p role="alert" className="text-[13px] text-bad">
          {problem}
        </p>
      ) : null}
    </div>
  );
}
