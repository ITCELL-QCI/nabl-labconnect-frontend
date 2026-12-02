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

/**
 * Opens a stored file in a new tab through a short-lived signed link from `GET /files/:id`.
 * The tab is opened during the click and pointed at the link once it arrives, so pop-up blockers allow it.
 */
export function useOpenFile() {
  const { toast } = useToast();
  const [openingId, setOpeningId] = useState<string | null>(null);
  const open = useCallback(
    async (fileId: string) => {
      const tab = window.open('', '_blank');
      setOpeningId(fileId);
      try {
        const link = await callApi('fileGet', { params: { id: fileId } });
        if (tab) tab.location.href = link.download.url;
        else window.location.assign(link.download.url);
      } catch (error) {
        tab?.close();
        toast(errorMessage(error), { tone: 'bad' });
      } finally {
        setOpeningId(null);
      }
    },
    [toast],
  );
  return { open, openingId };
}
