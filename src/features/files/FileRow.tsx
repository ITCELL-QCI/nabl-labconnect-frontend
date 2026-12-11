'use client';

import type { ReactNode } from 'react';
import type { FileRef } from '@/contract';
import { Icon } from '@/components/ui';
import { formatFileSize } from '@/lib/format';
import { useOpenFile } from './hooks';
import { OpenButtons } from './OpenButtons';

/** One stored file: name, size, and View and Download buttons that fetch a signed link. Extra buttons go in `actions`. */
export function FileRow({ file, label, actions }: { file: FileRef; label?: ReactNode; actions?: ReactNode }) {
  const { open, isOpening } = useOpenFile();
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-[10px] border border-line bg-surface px-[14px] py-[10px]">
      <span className="text-accent">
        <Icon name="doc" size={20} />
      </span>
      <span className="min-w-0 flex-1 basis-[160px]">
        <span className="block truncate text-[14px] font-medium text-ink">{file.name}</span>
        <span className="block text-[13px] text-muted">
          {label ? <>{label} · </> : null}
          {formatFileSize(file.sizeBytes)}
        </span>
      </span>
      <OpenButtons name={file.name} onOpen={(mode) => void open(file.id, mode)} busy={(mode) => isOpening(file.id, mode)} />
      {actions}
    </div>
  );
}
