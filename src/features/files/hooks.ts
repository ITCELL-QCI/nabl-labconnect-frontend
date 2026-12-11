'use client';

import { useMutation } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import type { FileKind, UploadedFile } from '@/contract';
import { useToast } from '@/components/ui';
import { callApi } from '@/lib/api';
import { errorMessage } from '@/lib/forms';

/** Sends one file to `POST /files`. Use the returned `id` in the request that attaches it. */
export function uploadFile(kind: FileKind, file: File): Promise<UploadedFile> {
  return callApi('fileUpload', { body: { kind }, file });
}

export function useUploadFile(kind: FileKind) {
  return useMutation({ mutationFn: (file: File) => uploadFile(kind, file) });
}

/** `view` shows a PDF or image in a new tab; `download` saves the file. */
export type OpenMode = 'view' | 'download';

/** A signed link: `url` saves the file, `viewUrl` (when there is one) shows it in the browser. */
interface OpenableLink {
  url: string;
  viewUrl?: string | null;
}

/**
 * Opens a short-lived signed link. `view` opens a new tab during the click (so pop-up blockers
 * allow it) and points it at the link once it arrives; a file the browser can't show is saved
 * instead. `download` saves the file without leaving the page. `key` names what is opening, for
 * a busy state: `isOpening(key)` or `isOpening(key, mode)`.
 */
export function useOpenLink() {
  const { toast } = useToast();
  const [opening, setOpening] = useState<{ key: string; mode: OpenMode } | null>(null);
  const open = useCallback(
    async (key: string, fetchLink: () => Promise<OpenableLink>, mode: OpenMode = 'view') => {
      const tab = mode === 'view' ? window.open('', '_blank') : null;
      setOpening({ key, mode });
      try {
        const link = await fetchLink();
        if (mode === 'download' || !link.viewUrl) {
          tab?.close();
          window.location.assign(link.url);
        } else if (tab) {
          tab.location.href = link.viewUrl;
        } else {
          window.location.assign(link.viewUrl);
        }
      } catch (error) {
        tab?.close();
        toast(errorMessage(error), { tone: 'bad' });
      } finally {
        setOpening(null);
      }
    },
    [toast],
  );
  const isOpening = useCallback(
    (key: string, mode?: OpenMode) => opening !== null && opening.key === key && (mode === undefined || opening.mode === mode),
    [opening],
  );
  return { open, isOpening };
}

/** Views or downloads a stored file through a short-lived signed link from `GET /files/:id`. */
export function useOpenFile() {
  const { open: openLink, isOpening } = useOpenLink();
  const open = useCallback(
    (fileId: string, mode: OpenMode = 'view') =>
      openLink(fileId, async () => (await callApi('fileGet', { params: { id: fileId } })).download, mode),
    [openLink],
  );
  return { open, isOpening };
}
