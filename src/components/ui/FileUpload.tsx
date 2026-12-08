'use client';

import { useRef, useState, type DragEvent, type ReactNode } from 'react';
import { IMAGE_CONTENT_TYPES, MAX_UPLOAD_BYTES, PDF_CONTENT_TYPES } from '@/contract';
import { cx } from '@/lib/cx';
import { formatFileSize } from '@/lib/format';
import { Button } from './Button';
import { useFieldControl } from './Field';
import { Icon } from './Icon';

/** What may be picked. The content types behind each come from the contract. */
export type UploadKind = 'pdf' | 'image';

const KIND: Record<UploadKind, { types: readonly string[]; extensions: RegExp; accept: string; label: string }> = {
  pdf: { types: PDF_CONTENT_TYPES, extensions: /\.pdf$/i, accept: '.pdf', label: 'PDF' },
  image: { types: IMAGE_CONTENT_TYPES, extensions: /\.(jpe?g|png|webp)$/i, accept: '.jpg,.jpeg,.png,.webp', label: 'JPG, PNG or WebP' },
};

/** Browsers leave `file.type` empty for some files, so the extension is the fallback. The API checks again. */
function matchesKind(file: File, kind: UploadKind): boolean {
  return file.type ? KIND[kind].types.includes(file.type) : KIND[kind].extensions.test(file.name);
}

/** What the row of a chosen file shows: a picked `File`, or a file already uploaded. */
export interface ShownFile {
  name: string;
  size: number;
}

export interface FileUploadProps {
  /** The chosen file, or null. The parent owns it (and uploads it when it chooses). */
  value: ShownFile | null;
  onChange: (file: File | null) => void;
  /** Which kinds of file may be chosen. Default: PDF only. */
  kinds?: readonly UploadKind[];
  /** Size limit. Default: the API's limit from the contract (10 MB). */
  maxBytes?: number;
  disabled?: boolean;
  className?: string;
  /** Shown instead of the chosen file's size, e.g. "Uploading…". */
  status?: ReactNode;
  /** Buttons before Replace on the chosen file's row, e.g. Open. */
  actions?: ReactNode;
}

/**
 * Pick or drop one file. It only holds the file: nothing is sent anywhere until the surrounding form submits it.
 * A file of the wrong type or over the size limit is refused with a message.
 */
export function FileUpload({
  value,
  onChange,
  kinds = ['pdf'],
  maxBytes = MAX_UPLOAD_BYTES,
  disabled,
  className,
  status,
  actions,
}: FileUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const control = useFieldControl({});
  const kindsLabel = kinds.map((kind) => KIND[kind].label).join(', ');
  const limits = `${kindsLabel}, up to ${formatFileSize(maxBytes)}`;

  const take = (file: File | undefined) => {
    if (!file) return;
    if (!kinds.some((kind) => matchesKind(file, kind))) {
      setProblem(`“${file.name}” can’t be used here. Choose a ${kindsLabel} file.`);
      return;
    }
    if (file.size > maxBytes) {
      setProblem(`“${file.name}” is ${formatFileSize(file.size)}. The limit is ${formatFileSize(maxBytes)}.`);
      return;
    }
    setProblem(null);
    onChange(file);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (!disabled) take(event.dataTransfer.files[0]);
  };

  const invalid = Boolean(problem) || control['aria-invalid'] === true;

  return (
    <div className={className}>
      <input
        ref={inputRef}
        type="file"
        className="sr-only"
        tabIndex={-1}
        accept={kinds.flatMap((kind) => [...KIND[kind].types, KIND[kind].accept]).join(',')}
        disabled={disabled}
        onChange={(event) => {
          take(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
      {value ? (
        <div className="flex items-center gap-3 rounded-[10px] border border-line bg-surface px-[14px] py-3">
          <span className="text-accent">
            <Icon name="doc" size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14px] font-medium text-ink">{value.name}</span>
            <span className="block text-[13px] text-muted">{status ?? formatFileSize(value.size)}</span>
          </span>
          {actions}
          <Button size="sm" disabled={disabled} onClick={() => inputRef.current?.click()}>
            Replace
          </Button>
          <Button
            size="sm"
            variant="danger"
            disabled={disabled}
            aria-label={`Remove ${value.name}`}
            onClick={() => {
              setProblem(null);
              onChange(null);
            }}
          >
            Remove
          </Button>
        </div>
      ) : (
        <div
          onDragOver={(event) => {
            event.preventDefault();
            if (!disabled) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cx(
            'flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[10px] border-[1.5px] border-dashed px-[14px] py-[14px]',
            dragging ? 'border-accent bg-accent-soft' : invalid ? 'border-bad bg-surface-2' : 'border-line bg-surface-2',
            disabled && 'opacity-60',
          )}
        >
          <span className="text-muted">
            <Icon name="upload" size={22} />
          </span>
          <span className="min-w-0 flex-1 basis-[180px] text-[14px]">
            <span className="block text-ink">Drop a file here, or choose one</span>
            <span className="block text-[13px] text-muted">{limits}</span>
          </span>
          <Button
            size="sm"
            id={control.id}
            aria-describedby={control['aria-describedby']}
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
          >
            Choose file
          </Button>
        </div>
      )}
      {problem ? (
        <p role="alert" className="mt-1.5 text-[13px] text-bad">
          {problem}
        </p>
      ) : null}
    </div>
  );
}

export interface FileListUploadProps {
  /** The chosen files. The parent owns them and sends them when the form is submitted. */
  value: readonly File[];
  onChange: (files: File[]) => void;
  kinds?: readonly UploadKind[];
  /** Most files that may be chosen. */
  maxFiles?: number;
  disabled?: boolean;
  className?: string;
}

/** Pick several files one after another (supporting documents). Each chosen file gets a row with Remove. */
export function FileListUpload({ value, onChange, kinds = ['pdf'], maxFiles = 10, disabled, className }: FileListUploadProps) {
  return (
    <div className={cx('grid gap-2', className)}>
      {value.map((file, index) => (
        <div
          key={`${file.name}-${index}`}
          className="flex items-center gap-3 rounded-[10px] border border-line bg-surface px-[14px] py-[10px]"
        >
          <span className="text-accent">
            <Icon name="doc" size={20} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14px] font-medium text-ink">{file.name}</span>
            <span className="block text-[13px] text-muted">{formatFileSize(file.size)}</span>
          </span>
          <Button
            size="sm"
            variant="danger"
            disabled={disabled}
            aria-label={`Remove ${file.name}`}
            onClick={() => onChange(value.filter((_, i) => i !== index))}
          >
            Remove
          </Button>
        </div>
      ))}
      {value.length < maxFiles ? (
        <FileUpload value={null} kinds={kinds} disabled={disabled} onChange={(file) => file && onChange([...value, file])} />
      ) : (
        <p className="text-[13px] text-muted">You can add up to {maxFiles} files.</p>
      )}
    </div>
  );
}
