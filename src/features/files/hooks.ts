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
 * Opens a short-lived signed link in a new tab. The tab is opened during the click and pointed at
 * the link once it arrives, so pop-up blockers allow it. `key` names what is opening, for a busy state.
 */
export function useOpenLink() {
  const { toast } = useToast();
  const [openingKey, setOpeningKey] = useState<string | null>(null);
  const open = useCallback(
    async (key: string, fetchLink: () => Promise<{ url: string }>) => {
      const tab = window.open('', '_blank');
      setOpeningKey(key);
      try {
        const link = await fetchLink();
        if (tab) tab.location.href = link.url;
        else window.location.assign(link.url);
      } catch (error) {
        tab?.close();
        toast(errorMessage(error), { tone: 'bad' });
      } finally {
        setOpeningKey(null);
      }
    },
    [toast],
  );
  return { open, openingKey };
}

/** Opens a stored file in a new tab through a short-lived signed link from `GET /files/:id`. */
export function useOpenFile() {
  const { open: openLink, openingKey } = useOpenLink();
  const open = useCallback(
    (fileId: string) =>
      openLink(fileId, async () => (await callApi('fileGet', { params: { id: fileId } })).download),
    [openLink],
  );
  return { open, openingId: openingKey };
}
